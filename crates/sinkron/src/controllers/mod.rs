pub mod collections;
pub mod documents;
pub mod files;
pub mod groups;

use std::sync::Arc;

use web_common::db::DbConnectionManager;

use crate::actors::sinkron::SinkronHandle;
use files::StorageConfig;

pub struct SinkronControllers {
    pub documents: documents::DocumentsController,
    pub collections: collections::CollectionsController,
    pub groups: groups::GroupsController,
    pub files: Arc<files::FilesController>,
}

impl SinkronControllers {
    pub fn new(
        db: DbConnectionManager,
        sinkron_actor: SinkronHandle,
        storage_config: StorageConfig,
    ) -> Self {
        Self {
            documents: documents::DocumentsController::new(
                sinkron_actor.clone(),
            ),
            collections: collections::CollectionsController::new(
                db.clone(),
                sinkron_actor,
            ),
            groups: groups::GroupsController::new(db.clone()),
            files: Arc::new(files::FilesController::new(db, storage_config)),
        }
    }
}
