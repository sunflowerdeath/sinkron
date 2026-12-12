use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::protocol::FilesUpdate;

// Collections

#[derive(Serialize, Deserialize)]
pub struct Id {
    pub id: String,
}

#[derive(Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Collection {
    pub id: String,
    pub is_ref: bool,
    pub colrev: i64,
    pub permissions: String,
    pub storage_limit: i64,
    pub used_storage: i64,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateCollection {
    pub id: String,
    pub is_ref: bool,
    pub permissions: String,
    pub storage_limit: i64,
}

// Triggers

#[derive(Serialize, Deserialize, Debug, Clone, Copy, Eq, PartialEq)]
#[serde(rename_all = "camelCase")]
pub enum TriggerEvent {
    Create,
    Update,
    Delete,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateTrigger {
    pub col_id: String,
    pub event: TriggerEvent,
    pub url: String,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeleteTrigger {
    pub id: Uuid,
    pub col_id: String,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TriggerPayload {
    pub col_id: String,
    pub doc_id: Uuid,
    pub event: TriggerEvent,
}

// TODO use with Into from models
#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Trigger {
    pub id: Uuid,
    pub col_id: String,
    pub event: TriggerEvent,
    pub url: String,
}

// Documents

#[derive(Debug, PartialEq, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct File {
    pub id: Uuid,
    pub size: i64,
    pub checksum: String,
    pub content_type: String,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Document {
    pub id: uuid::Uuid,
    pub created_at: chrono::DateTime<chrono::Utc>,
    pub updated_at: chrono::DateTime<chrono::Utc>,
    pub content: Option<String>,
    pub files: Vec<File>,
    pub col: String,
    pub colrev: i64,
    pub permissions: String,
}

#[derive(Serialize, Deserialize)]
pub struct CreateDocument {
    pub id: Uuid,
    pub col: String,
    pub content: String,
    pub files: Vec<Uuid>,
    pub permissions: Option<String>,
}

#[derive(Serialize, Deserialize)]
pub struct GetDocument {
    pub id: Uuid,
    pub col: String,
}

pub type DeleteDocument = GetDocument;

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateDocument {
    pub id: Uuid,
    pub col: String,
    pub content_update: Option<String>,
    pub files_update: Option<FilesUpdate>,
}

// Users & groups

#[derive(Serialize, Deserialize)]
pub struct AddRemoveUserToGroup {
    pub user: String,
    pub group: String,
}

#[derive(Serialize, Deserialize)]
pub struct Group {
    pub id: String,
    pub members: Vec<String>,
}

#[derive(Serialize, Deserialize, Clone)]
pub struct User {
    pub id: String,
    pub groups: Vec<String>,
}

// Files

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InitFileUpload {
    pub file_id: Uuid,
    pub col_id: String,
    pub size: u64,
    pub checksum: String,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UploadFileChunk {
    pub file_id: Uuid,
    pub col_id: String,
    pub chunk_number: u32, // starts from 1
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GetFileChunk {
    pub col_id: String,
    pub file_id: Uuid,
    pub chunk_number: u32,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GetFile {
    pub col_id: String,
    pub file_id: Uuid,
}
