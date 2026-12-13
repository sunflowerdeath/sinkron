use std::io::Cursor;
use std::sync::Arc;

use base64::prelude::*;
use bytes::Bytes;
use image::codecs::jpeg::JpegEncoder;
use image::imageops::FilterType;
use image::{DynamicImage, ImageReader};
use loro::{ExportMode, LoroDoc};
use uuid::Uuid;

use sinkron_client::SinkronClient;
use sinkron_common::db::DbConnectionManager;
use sinkron_common::types::{
    FilesUpdate, GetDocument, GetFile, UpdateDocument,
};

use crate::error::{RequestError, internal_error_with_msg};

pub struct PhotosController {
    db: DbConnectionManager,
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
) -> Result<Vec<u8>, RequestError> {
    let resized = if img.width() > max_size || img.height() > max_size {
        // DynamicImage::resize preserves aspect ratio and fits within the 
        // max_size x max_size box
        &img.resize(max_size, max_size, FilterType::Lanczos3)
    } else {
        img
    };

    let mut preview: Vec<u8> = Vec::new();
    let encoder = JpegEncoder::new_with_quality(&mut preview, 80);
    resized
        .write_with_encoder(encoder)
        .map_err(internal_error_with_msg("Couldn't encode image"))?;
    Ok(preview)
}

impl PhotosController {
    pub fn new(
        db: DbConnectionManager,
        sinkron_client: Arc<SinkronClient>,
    ) -> Self {
        Self { db, sinkron_client }
    }

    pub async fn generate_previews(
        &self,
        col_id: String,
        doc_id: Uuid,
    ) -> Result<(), RequestError> {
        // 1. get document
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

        // 2. download original image file
        let original = self
            .sinkron_client
            .get_file(GetFile {
                col_id: col_id.clone(),
                file_id: original_file.id,
            })
            .await
            .map_err(internal_error_with_msg("Couldn't download file"))?;

        // 3. generate previews
        // TODO lq - webp 16x16 0%
        // timeline - jpeg 512x512 80%
        // preview - jpeg 2560x2560 80%
        let img = ImageReader::new(Cursor::new(original))
            .with_guessed_format()
            .map_err(internal_error_with_msg("Couldn't guess image format"))?
            .decode()
            .map_err(internal_error_with_msg("Couldn't decode image"))?;

        let fullscreen_preview = generate_jpeg_preview(&img, 2560)?;
        let timeline_preview = generate_jpeg_preview(&img, 512)?;

        // 4. upload files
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

        // 5. update document
        let vv = loro_doc.oplog_vv();
        loro_doc
            .get_text("original")
            .insert(0, &original_file.id.to_string())
            .map_err(internal_error_with_msg("Couldn't update loro doc"))?;
        loro_doc
            .get_text("fullscreen_preview")
            .insert(0, &fullscreen_preview_id.to_string())
            .map_err(internal_error_with_msg("Couldn't update loro doc"))?;

        loro_doc
            .get_text("timeline_preview")
            .insert(0, &timeline_preview_id.to_string())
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
