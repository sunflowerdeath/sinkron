mod models;
mod repositories;
mod routes;
mod schema;
mod services;
mod skripton;

use std::env;

use crate::skripton::{SkriptonApp, SkriptonConfig};

const SKRIPTON_CONFIG_ENV_VAR: &str = "SKRIPTON_CONFIG";

#[tokio::main(flavor = "multi_thread", worker_threads = 4)]
pub async fn main() {
    env_logger::init();

    let Ok(config_str) = &env::var(SKRIPTON_CONFIG_ENV_VAR) else {
        log::error!(
            "Config not found! Set env variable \"{}\"",
            SKRIPTON_CONFIG_ENV_VAR
        );
        return;
    };

    let config = match serde_json::from_str::<SkriptonConfig>(config_str) {
        Ok(config) => config,
        Err(err) => {
            log::error!("Error parsing config:\n{}\n\n{}", err, config_str);
            return;
        }
    };

    let app = SkriptonApp::new(config);
    app.run().await;
}
