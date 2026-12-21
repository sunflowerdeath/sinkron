pub mod collections;
pub mod documents;
pub mod files;
pub mod groups;

use std::sync::Arc;

use web_common::db::DbConnectionManager;

use crate::actors::sinkron::SinkronHandle;
use files::StorageConfig;

pub struct SinkronServices {
    pub documents: Arc<documents::DocumentService>,
    pub collections: Arc<collections::CollectionService>,
    pub groups: Arc<groups::GroupService>,
    pub files: Arc<files::FileService>,
}

impl SinkronServices {
    pub fn new(
        db: DbConnectionManager,
        sinkron_actor: SinkronHandle,
        storage_config: StorageConfig,
    ) -> Self {
        let document_service =
            Arc::new(documents::DocumentService::new(sinkron_actor.clone()));
        let collection_service = Arc::new(collections::CollectionService::new(
            db.clone(),
            sinkron_actor,
        ));
        let group_service = Arc::new(groups::GroupService::new(db.clone()));
        let file_service = Arc::new(files::FileService::new(
            db,
            storage_config,
            collection_service.clone(),
        ));
        Self {
            documents: document_service,
            collections: collection_service,
            groups: group_service,
            files: file_service,
        }
    }
}
