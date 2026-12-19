use std::sync::Arc;

use axum::Router;
use diesel_migrations::{EmbeddedMigrations, embed_migrations};
use serde::Deserialize;

use sinkron_client::SinkronClient;
use web_common::db::{DbConfig, DbConnectionManager};
use web_common_auth::MIGRATIONS as AUTH_MIGRATIONS;

use crate::api::PhotonApi;
use crate::controllers::PhotonController;

const INTERNAL_PORT: &'static str = "8080";

pub const MIGRATIONS: EmbeddedMigrations = embed_migrations!();

fn default_host() -> String {
    "0.0.0.0".to_string()
}
fn default_port() -> u32 {
    3000
}

#[derive(Clone, Deserialize)]
pub struct SinkronConfig {
    pub url: String,
    pub token: String,
}

#[derive(Clone, Deserialize)]
pub struct PhotonConfig {
    #[serde(default = "default_host")]
    pub host: String,
    #[serde(default = "default_port")]
    pub port: u32,
    pub db: DbConfig,
    pub sinkron: SinkronConfig,
}

pub struct Photon {
    config: PhotonConfig,
    db: DbConnectionManager,
    #[allow(dead_code)]
    controller: Arc<PhotonController>,
    api: PhotonApi,
}

impl Photon {
    pub fn new(config: PhotonConfig) -> Self {
        let db = DbConnectionManager::new(config.db.clone());
        let sinkron_client = Arc::new(SinkronClient::new(
            config.sinkron.url.clone(),
            config.sinkron.token.clone(),
        ));
        let controller =
            Arc::new(PhotonController::new(db.clone(), sinkron_client));
        let api = PhotonApi::new(controller.clone());

        Self {
            config,
            db,
            controller,
            api,
        }
    }

    pub async fn run(&self) {
        self.db.run_migrations(AUTH_MIGRATIONS).await.unwrap();
        self.db.run_migrations(MIGRATIONS).await.unwrap();

        let public_server = {
            let router = Router::new().nest("/api", self.api.router());
            let host = format!("{}:{}", self.config.host, self.config.port);
            let listener = tokio::net::TcpListener::bind(host).await.unwrap();
            axum::serve(listener, router)
        };

        let internal_server = {
            let internal_router = self.api.internal_router();
            let internal_host = format!("0.0.0.0:{}", INTERNAL_PORT);
            let internal_listener =
                tokio::net::TcpListener::bind(internal_host).await.unwrap();
            axum::serve(internal_listener, internal_router)
        };

        // Try join returns if any future returns Err
        _ = tokio::try_join!(public_server, internal_server);
    }
}
