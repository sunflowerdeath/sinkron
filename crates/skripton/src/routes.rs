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

use crate::services::SkriptonServices;
use crate::services::users::UserProfile;

pub fn public_routes(services: Arc<SkriptonServices>) -> Router {
    let cors = CorsLayer::new()
        .allow_origin("http://localhost:1337".parse::<HeaderValue>().unwrap())
        .allow_methods(Any)
        .allow_headers(Any);

    let public_router = Router::new()
        .route("/", get(root))
        .route("/auth/issue_otp", post(issue_otp))
        .route("/auth/verify_otp", post(verify_otp))
        .with_state(services.clone());

    let auth = middleware::from_fn(auth_middleware(
        services.auth.clone(),
        "x-photon-auth-token".to_string(),
    ));

    let protected_router = Router::new()
        // Users
        .route("/profile", get(get_profile))
        /*
        // Spaces
        .route("/spaces/new", post())
        .route("/spaces/{id}/rename", post())
        .route("/spaces/{id}/rename", post())
        .route("/spaces/{id}/set_picture", post())
        .route("/spaces/{id}/delete", post())
        .route("/spaces/{id}/leave", post())
        .route("/spaces/{id}/members", get())
        .route("/spaces/{id}/members/{user_id/update", post())
        .route("/spaces/{id}/members/{user_id/remove", post())
        .route("/spaces/{id}/lock/{docId}", post())
        .route("/spaces/{id}/unlock/{docId}", post())
        .route("/spaces/{id}/copy_doc", post())
        // Invites
        .route("/invites/new", post())
        .route("/invites/{id}/edit", post())
        .route("/invites/{id}/accept", post())
        .route("/invites/{id}/decline", post())
        .route("/invites/{id}/cancel", post())
        .route("/invites/{id}/hide", post())
        */
        .layer(auth)
        .with_state(services);

    Router::new()
        .merge(public_router)
        .merge(protected_router)
        .layer(cors)
}

pub fn internal_routes(services: Arc<SkriptonServices>) -> Router {
    Router::new()
        .route("/last_otp", get(last_otp))
        .route("/sinkron_auth/{token}", post(sinkron_auth))
        .with_state(services)
}

async fn root() -> &'static str {
    "SKRIPTON"
}

async fn last_otp(State(services): State<Arc<SkriptonServices>>) -> Response {
    let res = services.auth.last_otp().await;
    match res {
        Ok(code) => (StatusCode::OK, code).into_response(),
        Err(err) => err_response(err),
    }
}

#[derive(Deserialize)]
struct IssueOtp {
    email: String,
}

async fn issue_otp(
    State(services): State<Arc<SkriptonServices>>,
    Json(payload): Json<IssueOtp>,
) -> Response {
    let res = services.auth.issue_otp(payload.email.clone()).await;
    json_response(res)
}

async fn verify_otp(
    State(services): State<Arc<SkriptonServices>>,
    Json(payload): Json<VerifyOtp>,
) -> Response {
    let res = services.user.auth(payload).await;
    json_response(res)
}

async fn sinkron_auth(
    State(services): State<Arc<SkriptonServices>>,
    Path(token): Path<String>,
) -> Response {
    let res = services.auth.check_auth_token(token).await;
    match res {
        Ok(user_id) => (StatusCode::OK, user_id.to_string()).into_response(),
        Err(err) => (StatusCode::UNAUTHORIZED, err.message).into_response(),
    }
}

async fn get_profile(
    State(services): State<Arc<SkriptonServices>>,
    Extension(user): Extension<CurrentUser>,
) -> Response {
    let res = services.users.get_user_profile(user.user_id).await;
    json_response(res)
}
