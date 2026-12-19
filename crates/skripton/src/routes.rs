use std::sync::Arc;

use axum::extract::{Path, State};
use axum::http::{HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Extension, Json, Router, middleware};
use serde::{Deserialize, Serialize};
use tower_http::cors::{Any, CorsLayer};

use web_common::error::RequestError;
use web_common::helpers::{err_response, json_response};
use web_common_auth::controller::VerifyOtp;
use web_common_auth::middleware::{CurrentUser, auth_middleware};

use crate::controllers::SkriptonController;
use crate::controllers::users_controller::UserProfile;

pub fn public_routes(controller: Arc<SkriptonController>) -> Router {
    let cors = CorsLayer::new()
        .allow_origin("http://localhost:1337".parse::<HeaderValue>().unwrap())
        .allow_methods(Any)
        .allow_headers(Any);

    let public_router = Router::new()
        .route("/", get(root))
        .route("/auth/issue_otp", post(issue_otp))
        .route("/auth/verify_otp", post(verify_otp))
        .with_state(controller.clone());

    let auth = middleware::from_fn(auth_middleware(
        controller.auth.clone(),
        "x-photon-auth-token".to_string(),
    ));

    let protected_router = Router::new()
        .route("/profile", get(get_profile))
        .layer(auth)
        .with_state(controller);

    Router::new()
        .merge(public_router)
        .merge(protected_router)
        .layer(cors)
}

pub fn internal_routes(controller: Arc<SkriptonController>) -> Router {
    Router::new()
        .route("/last_otp", get(last_otp))
        .route("/sinkron_auth/{token}", post(sinkron_auth))
        .with_state(controller)
}

#[derive(Deserialize)]
struct IssueOtp {
    email: String,
}

async fn root() -> &'static str {
    "Skripton api"
}

async fn last_otp(
    State(controller): State<Arc<SkriptonController>>,
) -> Response {
    let res = controller.auth.last_otp().await;
    match res {
        Ok(code) => (StatusCode::OK, code).into_response(),
        Err(err) => err_response(err),
    }
}

async fn issue_otp(
    State(controller): State<Arc<SkriptonController>>,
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
    controller: Arc<SkriptonController>,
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
    State(controller): State<Arc<SkriptonController>>,
    Json(payload): Json<VerifyOtp>,
) -> Response {
    let res = auth(controller, payload).await;
    json_response(res)
}

async fn sinkron_auth(
    State(controller): State<Arc<SkriptonController>>,
    Path(token): Path<String>,
) -> Response {
    let res = controller.auth.check_auth_token(token).await;
    match res {
        Ok(user_id) => (StatusCode::OK, user_id.to_string()).into_response(),
        Err(err) => (StatusCode::UNAUTHORIZED, err.message).into_response(),
    }
}

async fn get_profile(
    State(controller): State<Arc<SkriptonController>>,
    Extension(user): Extension<CurrentUser>,
) -> Response {
    let res = controller.users.get_user_profile(user.user_id).await;
    json_response(res)
}
