use std::path::PathBuf;

use async_trait::async_trait;
use bytes::Bytes;
use diesel::prelude::*;
use diesel_async::RunQueryDsl;
use s3;
use serde::Deserialize;
use tokio::fs;
use tokio::fs::OpenOptions;
use tokio::io;
use uuid::Uuid;

use sinkron_common::error::{SinkronError, internal_error};
use sinkron_common::types::File;

use crate::actors::sinkron::SinkronHandle;
use crate::db::{Db, DbConnection};
use crate::models;
use crate::schema;

pub const CHUNK_SIZE: u64 = 5 * 1024 * 1024; // 5 Mb

fn calc_chunks_count(file_size: u64) -> u32 {
    file_size.div_ceil(CHUNK_SIZE) as u32
}

#[derive(Clone, serde::Deserialize)]
#[serde(tag = "type")]
pub enum StorageConfig {
    #[serde(rename = "s3")]
    S3(S3StorageConfig),
    #[serde(rename = "fs")]
    Fs(FsStorageConfig),
}

#[derive(Clone, serde::Deserialize)]
pub struct S3StorageConfig {
    pub temp_bucket: S3BucketConfig,
    pub permanent_bucket: S3BucketConfig,
}

#[derive(Clone, serde::Deserialize)]
pub struct FsStorageConfig {
    pub temp_path: String,
    pub permanent_path: String,
}

/*
To upload a file client first initiates upload using `init_file_upload` method.
Then client uploads file chunks one by one using the `upload_file_chunk` method.
Uploaded chunks are placed in the temporary storage, which periodically deletes
old entries.

After all chunks have been uploaded, client can create file by attaching it to
a document.

While creating a file, if all chunks are located successfully, they are
combined into a single file, which is then stored in the persistent storage.

If some chunks are missing client should retry the uploading process from
the beginning. There can only be one upload process per file.
Calling `init_file_upload` again for the same file ID replaces the existing
upload process.
*/

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InitFileUpload {
    file_id: Uuid,
    col_id: String,
    size: i64,
    checksum: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GetFileChunk {
    col_id: String,
    file_id: Uuid,
    chunk_number: u32,
}

// no camel case, because it is used as Query in url
#[derive(Deserialize)]
pub struct GetFile {
    col_id: String,
    file_id: Uuid,
}

// no camel case, because it is used as Query in url
#[derive(Deserialize)]
pub struct UploadFileChunk {
    file_id: Uuid,
    col_id: String,
    chunk_number: u32, // starts from 1
}

pub struct FilesController {
    db: Db,
    sinkron_actor: SinkronHandle,
    storage_adapter: Box<dyn StorageAdapter + Send + Sync>,
}

impl FilesController {
    pub fn new(
        db: Db,
        sinkron_actor: SinkronHandle,
        config: StorageConfig,
    ) -> Self {
        let storage_adapter: Box<dyn StorageAdapter + Send + Sync> =
            match config {
                StorageConfig::S3(config) => Box::new(
                    S3StorageAdapter::new(config)
                        .expect("Failed to initialize S3StorageAdapter"),
                ),
                StorageConfig::Fs(config) => {
                    Box::new(FsStorageAdapter::new(config))
                }
            };
        FilesController {
            db,
            sinkron_actor,
            storage_adapter,
        }
    }

    async fn connect(&self) -> Result<DbConnection, SinkronError> {
        self.db.get().await.map_err(internal_error)
    }

    // TODO call from collecition api
    async fn get_collection(
        &self,
        conn: &mut DbConnection,
        id: &str,
    ) -> Result<models::Collection, SinkronError> {
        schema::collections::table
            .find(id)
            .first(conn)
            .await
            .map_err(|err| match err {
                diesel::NotFound => {
                    SinkronError::not_found("Collection not found")
                }
                err => SinkronError::internal(&err.to_string()),
            })
    }

    pub async fn init_file_upload(
        &self,
        props: InitFileUpload,
    ) -> Result<(), SinkronError> {
        let InitFileUpload {
            file_id,
            col_id,
            size,
            checksum,
        } = props;

        let mut conn = self.connect().await?;

        let count: i64 = schema::files::table
            .find(&file_id)
            .count()
            .get_result(&mut conn)
            .await
            .map_err(internal_error)?;
        if count > 0 {
            return Err(SinkronError::unprocessable(
                "File with such id already exists",
            ));
        }

        let col = self.get_collection(&mut conn, &col_id).await?;

        // TODO check max file size / collection file size limit

        // check collection storage
        let remaining_storage = col.storage_limit - col.used_storage;
        if remaining_storage < size {
            return Err(SinkronError::InsufficientStorage);
        }

        // delete previous uploads with same file_id
        diesel::delete(schema::file_uploads::table)
            .filter(schema::file_uploads::file_id.eq(&file_id))
            .execute(&mut conn)
            .await
            .map_err(internal_error)?;

        // create new file upload
        let id = Uuid::new_v4();
        let new_file_upload = models::NewFileUpload {
            id,
            file_id,
            col_id,
            size,
            checksum,
        };
        diesel::insert_into(schema::file_uploads::table)
            .values(&new_file_upload)
            .execute(&mut conn)
            .await
            .map_err(internal_error)?;

        Ok(())
    }

    pub async fn upload_file_chunk(
        &self,
        props: UploadFileChunk,
        data: bytes::Bytes,
    ) -> Result<(), SinkronError> {
        let UploadFileChunk {
            file_id,
            col_id,
            chunk_number,
        } = props;

        let mut conn = self.connect().await?;

        // check that file upload exists
        let file_upload: models::FileUpload = schema::file_uploads::table
            .filter(schema::file_uploads::file_id.eq(&file_id))
            .filter(schema::file_uploads::col_id.eq(&col_id))
            .first(&mut conn)
            .await
            .map_err(|err| match err {
                diesel::NotFound => SinkronError::FileNotFound { file_id },
                err => SinkronError::internal(&err.to_string()),
            })?;
        drop(conn);

        // check chunk number
        let chunks_count = calc_chunks_count(file_upload.size as u64);
        if chunk_number == 0 || chunk_number > chunks_count {
            return Err(SinkronError::unprocessable("Invalid chunk number"));
        }

        // store chunk via storage provider
        self.storage_adapter
            .upload_file_chunk(file_id, chunk_number, &data)
            .await
            .map_err(internal_error)?;

        Ok(())
    }

    async fn find_file_entity(
        &self,
        conn: &mut DbConnection,
        col_id: &str,
        file_id: Uuid,
    ) -> Result<models::File, SinkronError> {
        schema::files::table
            .find(file_id)
            .filter(schema::files::col_id.eq(col_id))
            .first::<models::File>(conn)
            .await
            .map_err(|err| match err {
                diesel::NotFound => SinkronError::not_found("File not found"),
                err => SinkronError::internal(&err.to_string()),
            })
    }

    pub async fn get_file_chunk(
        &self,
        props: GetFileChunk,
    ) -> Result<Bytes, SinkronError> {
        let GetFileChunk {
            col_id,
            file_id,
            chunk_number,
        } = props;
        let mut conn = self.connect().await?;
        let file = self.find_file_entity(&mut conn, &col_id, file_id).await?;
        let chunks_count = calc_chunks_count(file.size as u64);
        if chunk_number == 0 || chunk_number > chunks_count {
            return Err(SinkronError::unprocessable("Invalid chunk number"));
        }
        self.storage_adapter
            .get_file_chunk(file_id, chunk_number)
            .await
    }

    pub async fn get_file(
        &self,
        props: GetFile,
    ) -> Result<Bytes, SinkronError> {
        let GetFile { col_id, file_id } = props;
        let mut conn = self.connect().await?;
        let file = self.find_file_entity(&mut conn, &col_id, file_id).await?;
        let chunks_count = calc_chunks_count(file.size as u64);
        if chunks_count > 1 {
            return Err(SinkronError::unprocessable(
                "Method allows only files with 1 chunk",
            ));
        }
        self.storage_adapter.get_file_chunk(file_id, 1).await
    }

    pub async fn create_files(
        &self,
        conn: &mut DbConnection,
        col_id: String,
        doc_id: Uuid,
        files: Vec<Uuid>,
    ) -> Result<Vec<File>, SinkronError> {
        let col = self.get_collection(conn, &col_id).await?;

        // get file uploads from db
        let file_uploads = schema::file_uploads::table
            .filter(schema::file_uploads::file_id.eq_any(&files))
            .filter(schema::file_uploads::col_id.eq(&col_id))
            .load::<models::FileUpload>(conn)
            .await
            .map_err(internal_error)?;

        // check that all file uploads are found
        let mut total_file_size = 0;
        for file_id in files {
            let Some(file_upload) =
                file_uploads.iter().find(|f| f.file_id == file_id)
            else {
                return Err(SinkronError::FileNotFound { file_id });
            };
            total_file_size += file_upload.size;
        }

        // check that collection has enough space
        let remaining_storage = col.storage_limit - col.used_storage;
        if total_file_size > remaining_storage {
            return Err(SinkronError::InsufficientStorage);
        }

        // create permanent file via storage adapters
        let mut uploaded_files = Vec::new();
        for file_upload in &file_uploads {
            let models::FileUpload { file_id, size, .. } = file_upload;

            let res = self
                .storage_adapter
                .create_file_from_chunks(*file_id, *size as u64)
                .await;

            match res {
                Err(err) => {
                    // rollback created files to prevent orphans
                    for file in uploaded_files {
                        // ignore errors to return original error
                        let _ = self.storage_adapter.delete_file(file).await;
                    }
                    return Err(err);
                }
                Ok(()) => {
                    uploaded_files.push(*file_id);
                }
            };
        }

        let mut files = Vec::new();

        for file_upload in file_uploads {
            let models::FileUpload {
                file_id,
                size,
                checksum,
                ..
            } = file_upload;

            // delete file upload entity
            let _ = diesel::delete(schema::file_uploads::table)
                .filter(schema::file_uploads::id.eq(&file_upload.id))
                .execute(conn)
                .await
                .map_err(internal_error)?;

            // create permanent file entity
            let new_file = models::NewFile {
                id: file_id,
                col_id: col_id.clone(),
                doc_id,
                size,
                checksum: checksum.clone(),
            };
            diesel::insert_into(schema::files::table)
                .values(&new_file)
                .execute(conn)
                .await
                .map_err(internal_error)?;

            files.push(File {
                id: file_id,
                size,
                checksum,
                content_type: "TODO".to_string(), // TODO content-type
            });
        }

        // update col used storage
        let new_used_storage = col.used_storage + total_file_size;
        diesel::update(schema::collections::table)
            .filter(schema::collections::id.eq(col_id))
            .set(schema::collections::used_storage.eq(new_used_storage))
            .execute(conn)
            .await
            .map_err(internal_error)?;

        Ok(files)
    }

    pub async fn delete_files(
        &self,
        conn: &mut DbConnection,
        col_id: String,
        doc_id: Uuid,
        file_ids: Option<Vec<Uuid>>, // if None - delete all doc files
    ) -> Result<(), SinkronError> {
        let col = self.get_collection(conn, &col_id).await?;

        // get file entities
        let mut query = schema::files::table
            .into_boxed()
            .filter(schema::files::col_id.eq(&col_id))
            .filter(schema::files::doc_id.eq(&doc_id));
        if let Some(file_ids) = &file_ids {
            query = query.filter(schema::files::id.eq_any(file_ids));
        };
        let files = query
            .load::<models::File>(conn)
            .await
            .map_err(internal_error)?;

        // do not fail if some files are not found
        if files.is_empty() {
            return Ok(());
        }

        let mut total_file_size = 0;
        for file in files {
            total_file_size += file.size;
            let _ = self.storage_adapter.delete_file(file.id).await?;
        }

        // delete files entities
        let mut query = diesel::delete(schema::files::table)
            .into_boxed()
            .filter(schema::files::doc_id.eq(&doc_id))
            .filter(schema::files::col_id.eq(&col_id));
        if let Some(file_ids) = &file_ids {
            query = query.filter(schema::files::id.eq_any(file_ids));
        }
        let _ = query.execute(conn).await.map_err(internal_error)?;

        // update col used storage
        let new_used_storage = col.used_storage - total_file_size;
        diesel::update(schema::collections::table)
            .filter(schema::collections::id.eq(col_id))
            .set(schema::collections::used_storage.eq(new_used_storage))
            .execute(conn)
            .await
            .map_err(internal_error)?;

        Ok(())
    }
}

#[async_trait]
trait StorageAdapter {
    async fn upload_file_chunk(
        &self,
        file_id: Uuid,
        chunk_number: u32,
        content: &[u8],
    ) -> Result<(), SinkronError>;

    async fn create_file_from_chunks(
        &self,
        file_id: Uuid,
        file_size: u64,
    ) -> Result<(), SinkronError>;

    async fn get_file_chunk(
        &self,
        file_id: Uuid,
        chunk_number: u32,
    ) -> Result<Bytes, SinkronError>;

    async fn delete_file(&self, file_id: Uuid) -> Result<(), SinkronError>;
}

#[derive(Clone, serde::Deserialize)]
pub struct S3BucketConfig {
    pub region: String,
    pub endpoint: String,
    pub access_key_id: String,
    pub secret_access_key: String,
    pub bucket_name: String,
}

struct S3StorageAdapter {
    temp_bucket: Box<s3::Bucket>,
    permanent_bucket: Box<s3::Bucket>,
}

impl S3StorageAdapter {
    pub fn new(config: S3StorageConfig) -> Result<Self, s3::error::S3Error> {
        let temp_bucket = Self::bucket(config.temp_bucket)?;
        let permanent_bucket = Self::bucket(config.permanent_bucket)?;
        Ok(Self {
            temp_bucket,
            permanent_bucket,
        })
    }

    fn bucket(
        config: S3BucketConfig,
    ) -> Result<Box<s3::Bucket>, s3::error::S3Error> {
        let region = s3::Region::Custom {
            region: config.region,
            endpoint: config.endpoint,
        };
        let credentials = s3::creds::Credentials::new(
            Some(&config.access_key_id),
            Some(&config.secret_access_key),
            None,
            None,
            None,
        )
        .unwrap();
        s3::bucket::Bucket::new(
            &config.bucket_name,
            region,
            credentials.clone(),
        )
        .map(|bucket| bucket.with_path_style())
    }
}

#[async_trait]
impl StorageAdapter for S3StorageAdapter {
    async fn upload_file_chunk(
        &self,
        file_id: Uuid,
        chunk_number: u32,
        content: &[u8],
    ) -> Result<(), SinkronError> {
        let path = file_id.to_string() + "_" + &chunk_number.to_string();
        let _ = self
            .temp_bucket
            .put_object(path, content)
            .await
            .map_err(internal_error)?;

        Ok(())
    }

    async fn create_file_from_chunks(
        &self,
        file_id: Uuid,
        file_size: u64,
    ) -> Result<(), SinkronError> {
        // list chunks
        let chunks_prefix = file_id.to_string() + "_";
        let list_result = self
            .temp_bucket
            .list(chunks_prefix, None)
            .await
            .map_err(internal_error)?;

        let mut chunks_keys = Vec::new();
        let mut chunks_total_size = 0;
        for result in list_result {
            for object in result.contents {
                chunks_keys.push(object.key);
                chunks_total_size += object.size;
            }
        }
        chunks_keys.sort();

        if chunks_total_size != file_size {
            return Err(SinkronError::unprocessable(
                "Total size of uploaded chunks isn't equal to file size",
            ));
        }

        let chunks_count = calc_chunks_count(file_size);
        if chunks_keys.len() as u32 != chunks_count {
            return Err(SinkronError::FileMissingChunks { file_id });
        }

        let file_upload_path = file_id.to_string();
        let s3::serde_types::InitiateMultipartUploadResponse {
            upload_id, ..
        } = self
            .permanent_bucket
            .initiate_multipart_upload(
                &file_upload_path,
                "application/octet-stream", // TODO content type ?
            )
            .await
            .map_err(internal_error)?;

        let mut uploaded_parts = Vec::new();
        for key in chunks_keys {
            let chunk_data = self
                .temp_bucket
                .get_object(key)
                .await
                .map_err(internal_error)?;
            let part_number = uploaded_parts.len() as u32 + 1;
            let part = self
                .permanent_bucket
                .put_multipart_chunk(
                    chunk_data.bytes().to_vec(),
                    &file_upload_path,
                    part_number,
                    &upload_id,
                    "application/octet-stream", // TODO content_type
                )
                .await
                .map_err(internal_error)?;
            uploaded_parts.push(part);
        }

        _ = self
            .permanent_bucket
            .complete_multipart_upload(
                &file_upload_path,
                &upload_id,
                uploaded_parts,
            )
            .await
            .map_err(internal_error)?;

        Ok(())
    }

    async fn get_file_chunk(
        &self,
        file_id: Uuid,
        chunk_number: u32,
    ) -> Result<Bytes, SinkronError> {
        let start = (chunk_number as u64 - 1) * CHUNK_SIZE;
        let end = start + CHUNK_SIZE - 1;
        let data = self
            .permanent_bucket
            .get_object_range(file_id.to_string(), start, Some(end))
            .await
            .map_err(internal_error)?;
        Ok(data.into_bytes())
    }

    async fn delete_file(&self, file_id: Uuid) -> Result<(), SinkronError> {
        let key = file_id.to_string();
        let exists = self
            .permanent_bucket
            .object_exists(&key)
            .await
            .map_err(internal_error)?;
        // do not fail if file not found, but fail on other errors
        if !exists {
            return Ok(());
        }
        _ = self
            .permanent_bucket
            .delete_object(&key)
            .await
            .map_err(internal_error)?;
        Ok(())
    }
}

struct FsStorageAdapter {
    temp_path: PathBuf,
    permanent_path: PathBuf,
}

impl FsStorageAdapter {
    fn new(config: FsStorageConfig) -> Self {
        let temp_path = PathBuf::from(config.temp_path);
        std::fs::create_dir_all(&temp_path)
            .expect("Couldn't create directory for storing files");

        let permanent_path = PathBuf::from(config.permanent_path);
        std::fs::create_dir_all(&permanent_path)
            .expect("Couldn't create directory for storing files");

        Self {
            temp_path,
            permanent_path,
        }
    }

    fn chunk_path(&self, file_id: Uuid, chunk_number: u32) -> PathBuf {
        let filename = "".to_string()
            + &file_id.to_string()
            + "_"
            + &chunk_number.to_string();
        self.temp_path.join(filename)
    }
}

#[async_trait]
impl StorageAdapter for FsStorageAdapter {
    async fn upload_file_chunk(
        &self,
        file_id: Uuid,
        chunk_number: u32,
        content: &[u8],
    ) -> Result<(), SinkronError> {
        let path = self.chunk_path(file_id, chunk_number);
        fs::write(&path, content)
            .await
            .map_err(|err| SinkronError::internal(&err.to_string()))
    }

    async fn create_file_from_chunks(
        &self,
        file_id: Uuid,
        file_size: u64,
    ) -> Result<(), SinkronError> {
        let chunks_count = calc_chunks_count(file_size);

        let dest_path = self.permanent_path.join(file_id.to_string());
        let Ok(mut dest) = OpenOptions::new()
            .create_new(true)
            .append(true)
            .open(dest_path)
            .await
        else {
            return Err(SinkronError::internal(
                "Couldn't open destination file",
            ));
        };

        for i in 1..=chunks_count {
            let path = self.chunk_path(file_id, i);
            let Ok(mut source) = OpenOptions::new().read(true).open(path).await
            else {
                return Err(SinkronError::internal("Chunk not found"));
            };
            io::copy(&mut source, &mut dest).await.map_err(|err| {
                SinkronError::internal(&format!(
                    "Couldn't write to dest file: {}",
                    err.to_string()
                ))
            })?;
        }

        // TODO check checksum

        Ok(())
    }

    async fn get_file_chunk(
        &self,
        file_id: Uuid,
        chunk_number: u32,
    ) -> Result<Bytes, SinkronError> {
        Err(SinkronError::internal("Not implemented"))
    }

    async fn delete_file(&self, file_id: Uuid) -> Result<(), SinkronError> {
        Err(SinkronError::internal("Not implemented"))
    }
}
