use axum::debug_handler;
use axum::http::HeaderValue;
use std::sync::Arc;
use tower_http::cors::{Any, CorsLayer};

use axum::{
    Json, Router,
    extract::{Request, State},
    middleware,
    response::Response,
    routing::{get, post},
};
use serde::Deserialize;
use sinkron_common::api_helpers::json_response;
use uuid::Uuid;

use crate::controllers::PhotonController;
use crate::controllers::auth::VerifyOtp;
use crate::error::RequestError;

pub struct PhotonApi {
    controller: Arc<PhotonController>,
}

impl PhotonApi {
    pub fn new(controller: Arc<PhotonController>) -> Self {
        Self { controller }
    }

    pub fn router(&self) -> Router {
        let cors = CorsLayer::new()
            .allow_origin(
                "http://localhost:1337".parse::<HeaderValue>().unwrap(),
            )
            .allow_methods(Any)
            .allow_headers(Any);
        Router::new()
            .route("/", get(root))
            .route("/auth/issue_otp", post(issue_otp))
            .route("/auth/verify_otp", post(verify_otp))
            .route("/profile", get(get_profile))
            // .layer(middleware::from_fn_with_state(
            // self.clone(),
            // check_auth_token,
            // ))
            .layer(cors)
            .with_state(self.controller.clone())
    }
}

#[derive(Deserialize, serde::Serialize)]
struct IssueOtp {
    email: String,
}

#[derive(Deserialize)]
struct Id {
    id: Uuid,
}

async fn root() -> &'static str {
    "Photon api"
}

#[debug_handler]
async fn issue_otp(
    State(controller): State<Arc<PhotonController>>,
    Json(payload): Json<IssueOtp>,
) -> Response {
    let res = controller.auth.issue_otp(payload.email.clone()).await;
    json_response(res)
}

async fn verify_otp(
    State(controller): State<Arc<PhotonController>>,
    Json(payload): Json<VerifyOtp>,
) -> Response {
    let res = controller.auth.verify_otp(payload).await;
    json_response(res)
}

async fn get_profile(
    State(controller): State<Arc<PhotonController>>,
    Json(payload): Json<Id>,
) -> Response {
    let res = controller.auth.get_user_profile(payload.id).await;
    json_response(res)
}
