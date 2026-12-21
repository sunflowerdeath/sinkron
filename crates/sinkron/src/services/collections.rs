use diesel::prelude::*;
use diesel_async::RunQueryDsl;
use tokio::sync::oneshot;

use sinkron_common::error::{SinkronError, internal_error};
use sinkron_common::types::{
    Collection, CreateCollection, CreateTrigger, DeleteTrigger, Trigger,
};
use web_common::db::{DbConnection, DbConnectionManager};

use crate::actors::collection::{
    CollectionMessage, CreateTriggerMessage, DeleteTriggerMessage,
};
use crate::actors::sinkron::SinkronHandle;
use crate::models;
use crate::schema;

pub struct CollectionOps;

impl CollectionOps {
    pub async fn create_collection(
        &self,
        conn: &mut DbConnection,
        props: CreateCollection,
    ) -> Result<Collection, SinkronError> {
        if self.collection_exists(conn, &props.id).await? {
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
            .get_result(conn)
            .await
            .map_err(internal_error)?;
        Ok(col.into())
    }

    pub async fn collection_exists(
        &self,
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

    pub async fn get_collection(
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

    pub async fn get_triggers(
        &self,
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

pub struct CollectionService {
    db: DbConnectionManager,
    sinkron_actor: SinkronHandle,
    pub ops: CollectionOps,
}

impl CollectionService {
    pub fn new(db: DbConnectionManager, sinkron_actor: SinkronHandle) -> Self {
        CollectionService {
            db,
            sinkron_actor,
            ops: CollectionOps {},
        }
    }

    pub async fn connect(&self) -> Result<DbConnection, SinkronError> {
        self.db.get().await.map_err(internal_error)
    }

    pub async fn create_collection(
        &self,
        props: CreateCollection,
    ) -> Result<Collection, SinkronError> {
        let mut conn = self.connect().await?;
        self.ops.create_collection(&mut conn, props).await
    }

    pub async fn get_collection(
        &self,
        id: String,
    ) -> Result<Collection, SinkronError> {
        let mut conn = self.connect().await?;
        self.ops
            .get_collection(&mut conn, &id)
            .await
            .map(|c| c.into())
    }

    // TODO delete_collection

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
}
