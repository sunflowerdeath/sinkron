use diesel::prelude::*;
use uuid::Uuid;

use crate::schema;

#[derive(Selectable, Queryable)]
#[diesel(table_name = schema::collections)]
#[diesel(check_for_backend(diesel::pg::Pg))]
pub struct Collection {
    pub id: String,
    pub is_ref: bool,
    pub colrev: i64,
    pub permissions: String,
    pub storage_limit: i64,
    pub used_storage: i64,
}

impl Into<sinkron_common::types::Collection> for Collection {
    fn into(self) -> sinkron_common::types::Collection {
        let Collection {
            id,
            is_ref,
            colrev,
            permissions,
            storage_limit,
            used_storage,
        } = self;
        sinkron_common::types::Collection {
            id,
            is_ref,
            colrev,
            permissions,
            storage_limit,
            used_storage,
        }
    }
}

#[derive(Insertable)]
#[diesel(table_name = schema::collections)]
#[diesel(check_for_backend(diesel::pg::Pg))]
pub struct NewCollection {
    pub id: String,
    pub is_ref: bool,
    pub permissions: String,
    pub storage_limit: i64,
}

#[derive(Identifiable, Selectable, Queryable)]
#[diesel(table_name = schema::documents)]
#[diesel(check_for_backend(diesel::pg::Pg))]
pub struct Document {
    pub id: Uuid,
    pub created_at: chrono::DateTime<chrono::Utc>,
    pub updated_at: chrono::DateTime<chrono::Utc>,
    pub col_id: String,
    pub colrev: i64,
    pub content: Option<Vec<u8>>,
    pub is_deleted: bool,
    pub permissions: String,
}

#[derive(Insertable)]
#[diesel(table_name = schema::documents)]
pub struct NewDocument<'a> {
    pub id: Uuid,
    pub col_id: String,
    pub colrev: i64,
    pub content: Vec<u8>,
    pub permissions: &'a str,
}

#[derive(AsChangeset)]
#[diesel(table_name = schema::documents)]
pub struct DocumentUpdate<'a> {
    pub colrev: i64,
    pub is_deleted: bool,
    // None - update is skipped, Some(None) - inserts NULL
    pub content: Option<Option<&'a Vec<u8>>>,
}

#[derive(Selectable, Queryable)]
#[diesel(table_name = schema::refs)]
#[diesel(check_for_backend(diesel::pg::Pg))]
pub struct Ref {
    pub id: Uuid,
    pub doc_id: Uuid,
    pub col_id: String,
}

#[derive(Insertable)]
#[diesel(table_name = schema::refs)]
#[diesel(check_for_backend(diesel::pg::Pg))]
pub struct NewRef {
    pub doc_id: Uuid,
    pub col_id: String,
}

#[derive(Insertable)]
#[diesel(table_name = schema::groups)]
#[diesel(check_for_backend(diesel::pg::Pg))]
pub struct Group {
    pub id: String,
}

#[derive(Insertable)]
#[diesel(table_name = schema::members)]
#[diesel(check_for_backend(diesel::pg::Pg))]
pub struct Member {
    pub user: String,
    pub group: String,
}

#[derive(Selectable, Queryable)]
#[diesel(table_name = schema::file_uploads)]
#[diesel(check_for_backend(diesel::pg::Pg))]
pub struct FileUpload {
    pub id: Uuid,
    pub file_id: Uuid,
    pub created_at: chrono::DateTime<chrono::Utc>,
    pub col_id: String,
    pub size: i64,
    pub checksum: String,
}

#[derive(Insertable)]
#[diesel(table_name = schema::file_uploads)]
#[diesel(check_for_backend(diesel::pg::Pg))]
pub struct NewFileUpload {
    pub id: Uuid,
    pub file_id: Uuid,
    pub col_id: String,
    pub size: i64,
    pub checksum: String,
}

#[derive(Debug, diesel::types::Enum)]
#[diesel(sql_type = diesel::sql_types::Integer)]
pub enum TriggerEvent {
    Create = 1,
    Update = 2,
    Delete = 3,
}

impl Into<sinkron_common::types::TriggerEvent> for TriggerEvent {
    fn into(self) -> sinkron_common::types::TriggerEvent {
        match self {
            TriggerEvent::Create => sinkron_common::types::TriggerEvent::Create,
            TriggerEvent::Delete => sinkron_common::types::TriggerEvent::Delete,
            TriggerEvent::Update => sinkron_common::types::TriggerEvent::Update,
        }
    }
}

#[derive(Insertable, Identifiable, Selectable, Queryable, Associations)]
#[diesel(table_name = schema::triggers)]
#[diesel(check_for_backend(diesel::pg::Pg))]
#[diesel(belongs_to(Collection, foreign_key = col_id))]
pub struct Trigger {
    pub id: Uuid,
    pub col_id: String,
    pub event: TriggerEvent,
    pub url: String,
}

impl Into<sinkron_common::types::Trigger> for Trigger {
    fn into(self) -> sinkron_common::types::Trigger {
        let Trigger {
            id,
            col_id,
            event,
            url,
        } = self;
        sinkron_common::types::Trigger {
            id,
            col_id,
            event: event.into(),
            url,
        }
    }
}

#[derive(Identifiable, Selectable, Queryable, Associations)]
#[diesel(table_name = schema::files)]
#[diesel(check_for_backend(diesel::pg::Pg))]
#[diesel(belongs_to(Document, foreign_key = doc_id))]
pub struct File {
    pub id: Uuid,
    pub col_id: String,
    pub doc_id: Uuid,
    pub size: i64,
    pub checksum: String,
}

impl Into<sinkron_common::types::File> for File {
    fn into(self) -> sinkron_common::types::File {
        let File {
            id, size, checksum, ..
        } = self;
        sinkron_common::types::File {
            id,
            size,
            checksum,
            content_type: "content_type".to_string(), // TODO content-type
        }
    }
}

#[derive(Insertable)]
#[diesel(table_name = schema::files)]
#[diesel(check_for_backend(diesel::pg::Pg))]
pub struct NewFile {
    pub id: Uuid,
    pub col_id: String,
    pub doc_id: Uuid,
    pub size: i64,
    pub checksum: String,
}
