pub mod photos_controller;
pub mod users_controller;

use std::sync::Arc;

use sinkron_client::SinkronClient;
use web_common::db::DbConnectionManager;
use web_common::email::FakeEmailSender;
use web_common_auth::auth_controller::AuthController;

use photos_controller::PhotosController;
use users_controller::UsersController;

pub struct PhotonController {
    pub auth: Arc<AuthController>,
    pub users: UsersController,
    pub photos: PhotosController,
}

impl PhotonController {
    pub fn new(
        db: DbConnectionManager,
        sinkron_client: Arc<SinkronClient>,
    ) -> Self {
        let fake_sender = Arc::new(FakeEmailSender {});
        Self {
            auth: Arc::new(AuthController::new(db.clone(), fake_sender)),
            users: UsersController::new(db, sinkron_client.clone()),
            photos: PhotosController::new(sinkron_client),
        }
    }
}
