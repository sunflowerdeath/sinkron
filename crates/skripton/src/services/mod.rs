pub mod spaces;
pub mod users;

use std::sync::Arc;

use sinkron_client::SinkronClient;
use web_common::db::DbConnectionManager;
use web_common::email::FakeEmailSender;
use web_common_auth::controller::AuthController;

use users::UsersService;
use spaces::SpacesService;

pub struct SkriptonServices {
    pub auth: Arc<AuthController>,
    pub users: UsersService,
    pub spaces: SpacesService,
}

impl SkriptonServices {
    pub fn new(
        db: DbConnectionManager,
        sinkron_client: Arc<SinkronClient>,
    ) -> Self {
        let fake_sender = Arc::new(FakeEmailSender {});
        Self {
            auth: Arc::new(AuthController::new(db.clone(), fake_sender)),
            users: UsersService::new(db, sinkron_client.clone()),
            spaces: SpacesService::new(db, sinkron_client.clone()),
        }
    }
}
