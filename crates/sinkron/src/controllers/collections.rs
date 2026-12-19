use diesel::prelude::*;
use diesel_async::RunQueryDsl;
use tokio::sync::oneshot;

use sinkron_common::error::{SinkronError, internal_error};
use sinkron_common::types::{
    Collection, CreateCollection, CreateTrigger, DeleteTrigger, Trigger,
};
use web_common::db::DbConnectionManager;

use crate::actors::collection::{
    CollectionMessage, CreateTriggerMessage, DeleteTriggerMessage,
};
use crate::actors::sinkron::SinkronHandle;
use crate::models;
use crate::repositories::CollectionRepo;
use crate::schema;

pub struct CollectionsController {
    db: DbConnectionManager,
    sinkron_actor: SinkronHandle,
}

impl CollectionsController {
    pub fn new(db: DbConnectionManager, sinkron_actor: SinkronHandle) -> Self {
        CollectionsController { db, sinkron_actor }
    }

    pub async fn create_collection(
        &self,
        props: CreateCollection,
    ) -> Result<Collection, SinkronError> {
        let mut conn = self.db.get().await.map_err(internal_error)?;
        if CollectionRepo::exists(&mut conn, &props.id).await? {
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
        CollectionRepo::get(&mut conn, &id)
            .await
            .map(|col| col.into())
    }

    pub async fn create_trigger(
        &self,
        props: CreateTrigger,
    ) -> Result<Trigger, SinkronError> {
        let CreateTrigger { col_id, event, url } = props;
        let col_actor =
            self.sinkron_actor.get_or_spawn_col_actor(col_id).await?;
        let (sender, receiver) = oneshot::channel();
        col_actor
            .send(CollectionMessage::CreateTrigger(CreateTriggerMessage {
                event,
                url,
                reply: sender,
            }))
            .map_err(internal_error)?;
        receiver.await.map_err(internal_error)?
    }

    pub async fn delete_trigger(
        &self,
        props: DeleteTrigger,
    ) -> Result<(), SinkronError> {
        let DeleteTrigger { col_id, id } = props;
        let col_actor =
            self.sinkron_actor.get_or_spawn_col_actor(col_id).await?;
        let (sender, receiver) = oneshot::channel();
        col_actor
            .send(CollectionMessage::DeleteTrigger(DeleteTriggerMessage {
                id,
                reply: sender,
            }))
            .map_err(internal_error)?;
        receiver.await.map_err(internal_error)?
    }

    // TODO delete_collection
}
