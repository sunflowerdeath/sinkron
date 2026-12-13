pub mod auth;
pub mod photos_controller;

use std::sync::Arc;

use sinkron_client::SinkronClient;
use sinkron_common::db::DbConnectionManager;

use crate::email::FakeEmailSender;
use auth::AuthController;
use photos_controller::PhotosController;

pub struct PhotonController {
    pub auth: AuthController,
    pub photos: PhotosController,
}

impl PhotonController {
    pub fn new(
        db: DbConnectionManager,
        sinkron_client: Arc<SinkronClient>,
    ) -> Self {
        let fake_sender = Arc::new(FakeEmailSender {});
        Self {
            auth: AuthController::new(
                db.clone(),
                fake_sender,
                sinkron_client.clone(),
            ),
            photos: PhotosController::new(db, sinkron_client),
        }
    }
}
