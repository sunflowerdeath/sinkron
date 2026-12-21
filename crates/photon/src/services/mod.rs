pub mod photo_service;
pub mod user_service;

use std::sync::Arc;

use sinkron_client::SinkronClient;
use web_common::db::DbConnectionManager;
use web_common::email::FakeEmailSender;
use web_common_auth::service::AuthService;

use photo_service::PhotoService;
use user_service::UserService;

pub struct PhotonServices {
    pub auth: Arc<AuthService>,
    pub users: UserService,
    pub photos: PhotoService,
}

impl PhotonServices {
    pub fn new(
        db: DbConnectionManager,
        sinkron_client: Arc<SinkronClient>,
    ) -> Self {
        let fake_sender = Arc::new(FakeEmailSender {});
        let auth_service = Arc::new(AuthService::new(db.clone(), fake_sender));
        Self {
            auth: auth_service.clone(),
            users: UserService::new(db, sinkron_client.clone(), auth_service),
            photos: PhotoService::new(sinkron_client),
        }
    }
}
