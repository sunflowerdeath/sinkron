pub mod auth;

use std::sync::Arc;

use sinkron_client::SinkronClient;
use sinkron_common::db::DbConnectionManager;

use crate::email::FakeEmailSender;
use auth::AuthController;

pub struct PhotonController {
    pub auth: AuthController,
}

impl PhotonController {
    pub fn new(
        db: DbConnectionManager,
        sinkron_client: Arc<SinkronClient>,
    ) -> Self {
        let fake_sender = Arc::new(FakeEmailSender {});
        Self {
            auth: AuthController::new(db, fake_sender, sinkron_client),
        }
    }
}
