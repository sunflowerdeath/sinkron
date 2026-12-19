use std::io::Cursor;
use std::sync::Arc;

use base64::prelude::*;
use bytes::Bytes;
use image::codecs::jpeg::JpegEncoder;
use image::imageops::FilterType;
use image::metadata::Orientation;
use image::{DynamicImage, ImageDecoder, ImageFormat, ImageReader};
use loro::{ExportMode, LoroDoc, LoroMap, LoroValue};
use uuid::Uuid;

use sinkron_client::SinkronClient;
use sinkron_common::types::{
    FilesUpdate, GetDocument, GetFile, UpdateDocument,
};
use web_common::error::{RequestError, internal_error_with_msg};

pub struct PhotosController {
    sinkron_client: Arc<SinkronClient>,
}

fn loro_doc_from_base64(content: &str) -> Result<LoroDoc, String> {
    let decoded = BASE64_STANDARD
        .decode(content)
        .map_err(|_e| "Couldn't decode content from base64".to_string())?;
    let loro_doc = LoroDoc::new();
    if loro_doc.import(&decoded).is_err() {
        return Err(
            "Couldn't import snapshot, data might be corrupted".to_string()
        );
    }
    Ok(loro_doc)
}

fn generate_jpeg_preview(
    img: &DynamicImage,
    max_size: u32,
    quality: u8,
    filter: FilterType,
) -> Result<Vec<u8>, RequestError> {
    let resized = if img.width() > max_size || img.height() > max_size {
        // DynamicImage::resize preserves aspect ratio and fits within the
        // max_size * max_size box
        &img.resize(max_size, max_size, filter)
    } else {
        img
    };
    let mut preview: Vec<u8> = Vec::new();
    let encoder = JpegEncoder::new_with_quality(&mut preview, quality);
    resized
        .write_with_encoder(encoder)
        .map_err(internal_error_with_msg("Couldn't encode image"))?;
    Ok(preview)
}

struct DecodeResult {
    img: DynamicImage,
    format: String,
    width: u32,
    height: u32,
}

async fn decode_image(data: Bytes) -> Result<DecodeResult, RequestError> {
    let reader = ImageReader::new(Cursor::new(data))
        .with_guessed_format()
        .map_err(internal_error_with_msg("Couldn't guess image format"))?;
    let Some(format) = reader.format() else {
        return Err(RequestError::internal("Couldn't determine image format"));
    };
    let format_str = match format {
        ImageFormat::Jpeg => "jpeg".to_string(),
        ImageFormat::Png => "png".to_string(),
        _ => {
            return Err(RequestError::internal("Unsupported image format"));
        }
    };
    let mut decoder = reader
        .into_decoder()
        .map_err(internal_error_with_msg("Couldn't decode image"))?;
    // Get orientation from image metadata and apply to the image to display
    // it correctly
    let orientation =
        decoder.orientation().unwrap_or(Orientation::NoTransforms);
    let mut img = DynamicImage::from_decoder(decoder)
        .map_err(internal_error_with_msg("Couldn't decode image"))?;
    img.apply_orientation(orientation);
    let width = img.width();
    let height = img.height();
    Ok(DecodeResult {
        img,
        format: format_str,
        width,
        height,
    })
}

impl PhotosController {
    pub fn new(sinkron_client: Arc<SinkronClient>) -> Self {
        Self { sinkron_client }
    }

    pub async fn generate_previews(
        &self,
        col_id: String,
        doc_id: Uuid,
    ) -> Result<(), RequestError> {
        // Get document
        let doc = self
            .sinkron_client
            .get_document(GetDocument {
                col: col_id.clone(),
                id: doc_id,
            })
            .await
            .map_err(internal_error_with_msg("Couldn't get document"))?;

        let Some(content) = doc.content else {
            return Err(RequestError::internal("Document is deleted"));
        };
        let loro_doc = loro_doc_from_base64(&content)
            .map_err(|e| RequestError::internal(&e))?;

        let Some(original_file) = doc.files.get(0) else {
            return Err(RequestError::internal("Document has no files"));
        };

        // Download original image file
        let original = self
            .sinkron_client
            .get_file(GetFile {
                col_id: Some(col_id.clone()),
                file_id: original_file.id,
            })
            .await
            .map_err(internal_error_with_msg("Couldn't download file"))?;

        // Decode image
        let decoded = decode_image(original).await?;

        // Generate previews
        let fullscreen_preview = generate_jpeg_preview(
            &decoded.img,
            2560,
            80,
            FilterType::Lanczos3,
        )?;
        let timeline_preview =
            generate_jpeg_preview(&decoded.img, 384, 80, FilterType::Triangle)?;

        // Upload files
        // TODO should ignore remaining space
        let fullscreen_preview_id = self
            .sinkron_client
            .upload_file(col_id.clone(), Bytes::from(fullscreen_preview))
            .await
            .map_err(internal_error_with_msg("Couldn't upload image"))?;
        let timeline_preview_id = self
            .sinkron_client
            .upload_file(col_id.clone(), Bytes::from(timeline_preview))
            .await
            .map_err(internal_error_with_msg("Couldn't upload image"))?;

        // Update document
        let vv = loro_doc.oplog_vv();
        let Some(root) = loro_doc.try_get_map("root") else {
            return Err(RequestError::internal("Couldn't update loro doc"));
        };
        let generated = root
            .insert_container("generated", LoroMap::new())
            .map_err(internal_error_with_msg("Couldn't update loro doc"))?;
        generated
            .insert("format", LoroValue::String(decoded.format.into()))
            .map_err(internal_error_with_msg("Couldn't update loro doc"))?;
        generated
            .insert("width", LoroValue::I64(decoded.width as i64))
            .map_err(internal_error_with_msg("Couldn't update loro doc"))?;
        generated
            .insert("height", LoroValue::I64(decoded.height as i64))
            .map_err(internal_error_with_msg("Couldn't update loro doc"))?;
        generated
            .insert(
                "original",
                LoroValue::String(original_file.id.to_string().into()),
            )
            .map_err(internal_error_with_msg("Couldn't update loro doc"))?;
        generated
            .insert(
                "fullscreenPreview",
                LoroValue::String(fullscreen_preview_id.to_string().into()),
            )
            .map_err(internal_error_with_msg("Couldn't update loro doc"))?;
        generated
            .insert(
                "timelinePreview",
                LoroValue::String(timeline_preview_id.to_string().into()),
            )
            .map_err(internal_error_with_msg("Couldn't update loro doc"))?;
        let update = loro_doc.export(ExportMode::updates(&vv)).unwrap();
        let content_update = BASE64_STANDARD.encode(update);

        self.sinkron_client
            .update_document(UpdateDocument {
                id: doc_id,
                col: col_id,
                content_update: Some(content_update),
                files_update: Some(FilesUpdate {
                    add: vec![fullscreen_preview_id, timeline_preview_id],
                    delete: vec![],
                }),
            })
            .await
            .map_err(internal_error_with_msg("Couldn't update document"))?;

        Ok(())
    }
}
