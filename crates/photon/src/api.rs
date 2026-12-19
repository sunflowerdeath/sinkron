use std::sync::Arc;

use axum::extract::{Path, Request, State};
use axum::http::{HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Extension, Json, Router, middleware};
use serde::{Deserialize, Serialize};
use tokio::time::Instant;
use tower_http::cors::{Any, CorsLayer};
use uuid::Uuid;

use sinkron_common::api_helpers::{
    err_response, get_header_value, json_response,
};
use sinkron_common::types::TriggerPayload;
use web_common::error::RequestError;
use web_common_auth::auth_controller::VerifyOtp;

use crate::controllers::PhotonController;
use crate::controllers::users_controller::UserProfile;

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

        let public_router = Router::new()
            .route("/", get(root))
            .route("/auth/issue_otp", post(issue_otp))
            .route("/auth/verify_otp", post(verify_otp))
            .with_state(self.controller.clone());

        let protected_router = Router::new()
            .route("/profile", get(get_profile))
            .layer(middleware::from_fn_with_state(
                self.controller.clone(),
                check_auth_token,
            ))
            .with_state(self.controller.clone());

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
            .with_state(self.controller.clone())
    }
}

#[derive(Deserialize)]
struct IssueOtp {
    email: String,
}

async fn root() -> &'static str {
    "Photon api"
}

async fn last_otp(State(controller): State<Arc<PhotonController>>) -> Response {
    let res = controller.auth.last_otp().await;
    match res {
        Ok(code) => (StatusCode::OK, code).into_response(),
        Err(err) => err_response(err),
    }
}

async fn sinkron_create_trigger(
    State(controller): State<Arc<PhotonController>>,
    Json(payload): Json<TriggerPayload>,
) -> Response {
    let TriggerPayload { col_id, doc_id, .. } = payload;
    log::debug!("Received create trigger, doc_id: {}", doc_id);
    tokio::spawn(async move {
        let start = Instant::now();
        let res = controller.photos.generate_previews(col_id, doc_id).await;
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

async fn issue_otp(
    State(controller): State<Arc<PhotonController>>,
    Json(payload): Json<IssueOtp>,
) -> Response {
    let res = controller.auth.issue_otp(payload.email.clone()).await;
    json_response(res)
}

#[derive(Serialize)]
struct AuthResponse {
    token: String,
    user: UserProfile,
}

async fn auth(
    controller: Arc<PhotonController>,
    props: VerifyOtp,
) -> Result<AuthResponse, RequestError> {
    let client_string = props.client_string.clone();
    let otp = controller.auth.verify_otp(props).await?;
    let user = controller.users.get_or_create_user(otp.email).await?;
    let token = controller
        .auth
        .create_auth_token(user.id, client_string)
        .await?;
    Ok(AuthResponse {
        user: UserProfile {
            id: user.id.to_string(),
        },
        token: token.token.to_string(),
    })
}

async fn verify_otp(
    State(controller): State<Arc<PhotonController>>,
    Json(payload): Json<VerifyOtp>,
) -> Response {
    let res = auth(controller, payload).await;
    json_response(res)
}

#[derive(Clone)]
struct CurrentUser {
    user_id: Uuid,
}

async fn sinkron_auth(
    State(controller): State<Arc<PhotonController>>,
    Path(token): Path<String>,
) -> Response {
    let res = controller.auth.check_auth_token(token).await;
    match res {
        Ok(user_id) => (StatusCode::OK, user_id.to_string()).into_response(),
        Err(err) => (StatusCode::UNAUTHORIZED, err.message).into_response(),
    }
}

async fn check_auth_token(
    State(controller): State<Arc<PhotonController>>,
    mut req: Request,
    next: middleware::Next,
) -> Response {
    let Some(header) = get_header_value(&req, "x-photon-auth-token") else {
        return err_response(RequestError::auth_failed(
            "Invalid user authorization token",
        ));
    };
    match controller.auth.check_auth_token(header).await {
        Ok(user_id) => {
            req.extensions_mut().insert(CurrentUser { user_id });
            next.run(req).await
        }
        Err(error) => err_response(error),
    }
}

async fn get_profile(
    State(controller): State<Arc<PhotonController>>,
    Extension(user): Extension<CurrentUser>,
) -> Response {
    let res = controller.users.get_user_profile(user.user_id).await;
    json_response(res)
}
