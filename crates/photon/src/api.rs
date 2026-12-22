use std::sync::Arc;

use axum::extract::{Path, State};
use axum::http::{HeaderName, HeaderValue, Method, StatusCode, header};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Extension, Json, Router, middleware};
use serde::Deserialize;
use tokio::time::Instant;
use tower_http::cors::{Any, CorsLayer};

use sinkron_common::types::TriggerPayload;
use web_common::helpers::{err_response, json_response};
use web_common_auth::middleware::{
    AuthMiddlewareProps, CurrentUser, auth_middleware,
};
use web_common_auth::service::VerifyOtp;

use crate::services::PhotonServices;

pub struct PhotonApi {
    services: Arc<PhotonServices>,
}

impl PhotonApi {
    pub fn new(services: Arc<PhotonServices>) -> Self {
        Self { services }
    }

    pub fn router(&self) -> Router {
        let cors = CorsLayer::new()
            .allow_origin(
                "http://localhost:1337".parse::<HeaderValue>().unwrap(),
            )
            .allow_methods([Method::GET, Method::POST])
            .allow_headers([
                header::CONTENT_TYPE,
                header::ACCEPT,
                HeaderName::from_static("x-photon-auth-token"),
            ])
            .allow_credentials(true);

        let public_router = Router::new()
            .route("/", get(root))
            .route("/issue_otp", post(issue_otp))
            .route("/auth_by_otp", post(auth_by_otp))
            .with_state(self.services.clone());

        let auth = middleware::from_fn(auth_middleware(AuthMiddlewareProps {
            auth_service: self.services.auth.clone(),
            header_name: Some("x-photon-auth-token".to_string()),
            cookie_name: Some("photon-auth-token".to_string()),
        }));

        let protected_router = Router::new()
            .route("/profile", get(profile))
            .layer(auth)
            .with_state(self.services.clone());

        Router::new()
            .merge(public_router)
            .merge(protected_router)
            .layer(cors)
    }

    pub fn internal_router(&self) -> Router {
        Router::new()
            .route("/last_otp", get(last_otp))
            .route("/sinkron_auth/{token}", post(sinkron_auth))
            .route("/sinkron_create_trigger", post(sinkron_create_trigger))
            .with_state(self.services.clone())
    }
}

async fn root() -> &'static str {
    "Photon api"
}

async fn last_otp(State(services): State<Arc<PhotonServices>>) -> Response {
    let res = services.auth.last_otp().await;
    match res {
        Ok(code) => (StatusCode::OK, code).into_response(),
        Err(err) => err_response(err),
    }
}

async fn sinkron_auth(
    State(services): State<Arc<PhotonServices>>,
    Path(token): Path<String>,
) -> Response {
    let res = services.auth.check_auth_token(token).await;
    match res {
        Ok(user_id) => (StatusCode::OK, user_id.to_string()).into_response(),
        Err(err) => (StatusCode::UNAUTHORIZED, err.message).into_response(),
    }
}

async fn sinkron_create_trigger(
    State(services): State<Arc<PhotonServices>>,
    Json(payload): Json<TriggerPayload>,
) -> Response {
    let TriggerPayload { col_id, doc_id, .. } = payload;
    log::debug!("Received create trigger, doc_id: {}", doc_id);
    tokio::spawn(async move {
        let start = Instant::now();
        let res = services.photos.generate_previews(col_id, doc_id).await;
        match res {
            Err(err) => {
                log::debug!(
                    "Couldn't generate preview, doc_id: {}\n{}",
                    doc_id,
                    err
                );
            }
            Ok(()) => {
                log::trace!(
                    "Previews generated for doc: {} in {}ms",
                    doc_id,
                    start.elapsed().as_millis()
                );
            }
        };
    });
    StatusCode::OK.into_response()
}

#[derive(Deserialize)]
struct IssueOtp {
    email: String,
}

async fn issue_otp(
    State(services): State<Arc<PhotonServices>>,
    Json(payload): Json<IssueOtp>,
) -> Response {
    let res = services.auth.issue_otp(payload.email).await;
    json_response(res)
}

async fn auth_by_otp(
    State(services): State<Arc<PhotonServices>>,
    Json(payload): Json<VerifyOtp>,
) -> Response {
    let res = services.users.auth_by_otp(payload).await;
    json_response(res)
}

async fn profile(
    State(services): State<Arc<PhotonServices>>,
    Extension(user): Extension<CurrentUser>,
) -> Response {
    let res = services.users.profile(user.user_id).await;
    json_response(res)
}
