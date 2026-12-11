use diesel::prelude::*;
use diesel_async::RunQueryDsl;
use uuid::Uuid;

use sinkron_common::error::{SinkronError, internal_error};
use sinkron_common::types::{
    Collection, CreateCollection, CreateTrigger, DeleteTrigger, TriggerEvent,
};

use crate::actors::sinkron::SinkronHandle;
use crate::db::{Db, DbConnection};
use crate::models;
use crate::schema;

pub async fn get_collection_entity(
    conn: &mut DbConnection,
    id: &str,
) -> Result<models::Collection, SinkronError> {
    schema::collections::table
        .find(id)
        .first(conn)
        .await
        .map_err(|err| match err {
            diesel::NotFound => SinkronError::not_found("Collection not found"),
            err => SinkronError::internal(&err.to_string()),
        })
}

pub async fn get_collection_triggers(
    conn: &mut DbConnection,
    id: &str,
) -> Result<Vec<models::Trigger>, SinkronError> {
    schema::triggers::table
        .filter(schema::triggers::col_id.eq(&id))
        .get_results(conn)
        .await
        .map_err(internal_error)
}

pub async fn check_collection_exists(
    conn: &mut DbConnection,
    id: &str,
) -> Result<(), SinkronError> {
    let count: i64 = schema::collections::table
        .find(id)
        .count()
        .get_result(conn)
        .await
        .map_err(internal_error)?;
    if count == 0 {
        Err(SinkronError::not_found("Collection not found"))
    } else {
        Ok(())
    }
}

pub struct CollectionsController {
    db: Db,
    sinkron_actor: SinkronHandle,
}

impl CollectionsController {
    pub fn new(db: Db, sinkron_actor: SinkronHandle) -> Self {
        CollectionsController { db, sinkron_actor }
    }

    pub async fn create_collection(
        &self,
        props: CreateCollection,
    ) -> Result<Collection, SinkronError> {
        let mut conn = self.db.get().await.map_err(internal_error)?;
        let cnt: i64 = schema::collections::table
            .filter(schema::collections::id.eq(&props.id))
            .count()
            .get_result(&mut conn)
            .await
            .map_err(internal_error)?;
        if cnt != 0 {
            return Err(SinkronError::unprocessable("Duplicate collection id"));
        }
        let new_col = models::NewCollection {
            id: props.id,
            is_ref: props.is_ref,
            permissions: props.permissions,
            storage_limit: props.storage_limit,
        };
        let col = diesel::insert_into(schema::collections::table)
            .values(&new_col)
            .returning(models::Collection::as_returning())
            .get_result(&mut conn)
            .await
            .map_err(internal_error)?;
        Ok(col.into())
    }

    pub async fn get_collection(
        &self,
        id: String,
    ) -> Result<Collection, SinkronError> {
        let mut conn = self.db.get().await.map_err(internal_error)?;
        get_collection_entity(&mut conn, &id)
            .await
            .map(|col| col.into())
    }

    pub async fn create_trigger(
        &self,
        props: CreateTrigger,
    ) -> Result<Uuid, SinkronError> {
        let CreateTrigger { col_id, event, url } = props;

        let mut conn = self.db.get().await.map_err(internal_error)?;
        check_collection_exists(&mut conn, &col_id).await?;

        let id = Uuid::new_v4();
        let pg_event = match event {
            TriggerEvent::Create => models::TriggerEvent::Create,
            TriggerEvent::Update => models::TriggerEvent::Update,
            TriggerEvent::Delete => models::TriggerEvent::Delete,
        };
        let trigger = models::Trigger {
            id,
            col_id,
            event: pg_event,
            url,
        };
        let _ = diesel::insert_into(schema::triggers::table)
            .values(&trigger)
            .execute(&mut conn)
            .await
            .map_err(internal_error)?;

        // TODO update running collection actor ?

        Ok(id)
    }

    pub async fn delete_trigger(
        &self,
        props: DeleteTrigger,
    ) -> Result<(), SinkronError> {
        let DeleteTrigger { id, col_id } = props;
        let mut conn = self.db.get().await.map_err(internal_error)?;
        let num = diesel::delete(schema::triggers::table)
            .filter(schema::triggers::id.eq(&id))
            .filter(schema::triggers::col_id.eq(&col_id))
            .execute(&mut conn)
            .await
            .map_err(internal_error)?;
        if num == 0 {
            Err(SinkronError::not_found("Trigger not found"))
        } else {
            // TODO update running collection actor ?
            Ok(())
        }
    }

    // TODO delete_collection
}
