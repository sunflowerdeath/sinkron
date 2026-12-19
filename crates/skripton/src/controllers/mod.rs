pub mod users_controller;

use std::sync::Arc;

use sinkron_client::SinkronClient;
use web_common::db::DbConnectionManager;
use web_common::email::FakeEmailSender;
use web_common_auth::controller::AuthController;

use users_controller::UsersController;

pub struct SkriptonController {
    pub auth: Arc<AuthController>,
    pub users: UsersController,
}

impl SkriptonController {
    pub fn new(
        db: DbConnectionManager,
        sinkron_client: Arc<SinkronClient>,
    ) -> Self {
        let fake_sender = Arc::new(FakeEmailSender {});
        Self {
            auth: Arc::new(AuthController::new(db.clone(), fake_sender)),
            users: UsersController::new(db, sinkron_client.clone()),
        }
    }
}
