use std::sync::Arc;

use diesel::prelude::*;
use diesel_async::RunQueryDsl;
use serde::Serialize;
use uuid::Uuid;

use sinkron_client::SinkronClient;
use web_common::db::{DbConnection};
use web_common::error::{RequestError, internal_error};

use crate::models;
use crate::schema;

#[derive(Serialize)]
pub struct CreateSpace {
    pub owner_id: Uuid,
    pub name: String,
}

pub fn create_space(
    _conn: &mut DbConnection,
    _sinkron_client: Arc<SinkronClient>,
    props: CreateSpace,
) -> Result<(), RequestError> {
    // TODO
    Err(RequestError::internal("Not implemented"))
}
