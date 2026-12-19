use diesel::prelude::*;
use diesel_async::RunQueryDsl;

use sinkron_common::error::{SinkronError, internal_error};
use web_common::db::DbConnection;

use crate::models;
use crate::schema;

pub struct CollectionRepo;

impl CollectionRepo {
    pub async fn exists(
        conn: &mut DbConnection,
        id: &str,
    ) -> Result<bool, SinkronError> {
        let count: i64 = schema::collections::table
            .find(id)
            .count()
            .get_result(conn)
            .await
            .map_err(internal_error)?;
        Ok(count == 1)
    }

    pub async fn get(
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

    pub async fn get_triggers(
        conn: &mut DbConnection,
        id: &str,
    ) -> Result<Vec<models::Trigger>, SinkronError> {
        schema::triggers::table
            .filter(schema::triggers::col_id.eq(&id))
            .get_results(conn)
            .await
            .map_err(internal_error)
    }
}
