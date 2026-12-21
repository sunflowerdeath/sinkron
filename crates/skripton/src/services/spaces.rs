use std::sync::Arc;

use diesel::prelude::*;
use diesel_async::RunQueryDsl;
use serde::Serialize;
use uuid::Uuid;

use sinkron_client::SinkronClient;
use sinkron_common::permissions::{Permissions, Role};
use sinkron_common::types::CreateCollection;
use web_common::db::{DbConnection, DbConnectionManager};
use web_common::error::{RequestError, internal_error};

use crate::models;
use crate::repositories::spaces::create_space;
use crate::schema;

#[derive(Serialize)]
pub struct CreateSpace {
    pub owner_id: Uuid,
    pub name: String,
}

#[derive(Serialize)]
pub struct RenameSpace {
    pub space_id: Uuid,
    pub name: String,
}

#[derive(Serialize)]
pub struct SetSpacePicture {
    pub space_id: Uuid,
    pub picture: String,
}

#[derive(Serialize)]
pub struct AddMember {
    pub space_id: Uuid,
    // TODO
}

pub struct SpaceService {
    db: DbConnectionManager,
    sinkron_client: Arc<SinkronClient>,
}

impl SpaceService {
    pub fn new(
        db: DbConnectionManager,
        sinkron_client: Arc<SinkronClient>,
    ) -> Self {
        Self { db, sinkron_client }
    }

    // Controllers

    pub async fn create_space(
        &self,
        props: CreateSpace,
    ) -> Result<(), RequestError> {
        let mut conn = self.db.get().await.map_err(internal_error)?;
        create_space(&mut conn, self.sinkron_client.clone(), props)
    }

    pub async fn delete_space(&self, id: Uuid) -> Result<(), RequestError> {
        let mut conn = self.db.get().await.map_err(internal_error)?;
        Err(RequestError::internal("Not implemented"))
    }

    pub async fn rename_space(
        &self,
        props: RenameSpace,
    ) -> Result<(), RequestError> {
        let mut conn = self.db.get().await.map_err(internal_error)?;
        Err(RequestError::internal("Not implemented"))
    }

    pub async fn set_picture(
        &self,
        props: SetSpacePicture,
    ) -> Result<(), RequestError> {
        let mut conn = self.db.get().await.map_err(internal_error)?;
        Err(RequestError::internal("Not implemented"))
    }

    pub async fn get_members(&self, id: Uuid) -> Result<(), RequestError> {
        let mut conn = self.db.get().await.map_err(internal_error)?;
        Err(RequestError::internal("Not implemented"))
    }

    pub async fn add_member(
        &self,
        props: AddMember,
    ) -> Result<(), RequestError> {
        let mut conn = self.db.get().await.map_err(internal_error)?;
        Err(RequestError::internal("Not implemented"))
    }

    pub async fn get_member_role(&self) -> Result<(), RequestError> {
        let mut conn = self.db.get().await.map_err(internal_error)?;
        Err(RequestError::internal("Not implemented"))
    }

    pub async fn check_member_role(&self) -> Result<(), RequestError> {
        let mut conn = self.db.get().await.map_err(internal_error)?;
        Err(RequestError::internal("Not implemented"))
    }

    pub async fn get_member(&self) -> Result<(), RequestError> {
        let mut conn = self.db.get().await.map_err(internal_error)?;
        Err(RequestError::internal("Not implemented"))
    }

    pub async fn change_member_role(&self) -> Result<(), RequestError> {
        let mut conn = self.db.get().await.map_err(internal_error)?;
        Err(RequestError::internal("Not implemented"))
    }

    pub async fn remove_member(&self) -> Result<(), RequestError> {
        let mut conn = self.db.get().await.map_err(internal_error)?;
        Err(RequestError::internal("Not implemented"))
    }

    // get_user_space ?
    //
    // get_user_spaces
    //
    // lock_document
    //
    // copy_document_to_another_space

    // Helpers
    
    pub async fn create_space_hz() {
    }
}
