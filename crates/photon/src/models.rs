use diesel::prelude::*;
use uuid::Uuid;

use crate::schema;

#[derive(serde::Serialize, Selectable, Queryable)]
#[diesel(table_name = schema::users)]
#[diesel(check_for_backend(diesel::pg::Pg))]
pub struct User {
    pub id: Uuid,
    pub created_at: chrono::DateTime<chrono::Utc>,
    pub updated_at: chrono::DateTime<chrono::Utc>,
    pub email: String,
    pub is_disabled: bool,
    pub picture: String, // json
}

#[derive(Insertable)]
#[diesel(table_name = schema::users)]
#[diesel(check_for_backend(diesel::pg::Pg))]
pub struct NewUser {
    pub id: Uuid,
    pub email: String,
    pub picture: String,
}
