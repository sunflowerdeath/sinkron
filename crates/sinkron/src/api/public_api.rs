use std::sync::Arc;

use axum::body::Bytes;
use axum::extract::ws::{Message, WebSocket, WebSocketUpgrade};
use axum::extract::{DefaultBodyLimit, Query, Request, State};
use axum::http::HeaderValue;
use axum::response::Response;
use axum::routing::{any, post};
use axum::{Json, Router, middleware};
use log::debug;
use serde::Deserialize;
use tower_http::cors::{Any, CorsLayer};

use sinkron_common::error::{SinkronError, internal_error};
use sinkron_common::protocol::{ServerMessage, serialize_with_channel_prefix};

use crate::actors::sinkron::{
    ConnectMessage, SinkronActorMessage, SinkronHandle,
};
use crate::api::helpers::{
    bin_response, err_response, get_header_value, json_response,
};
use crate::config::PublicApiConfig;
use crate::controllers::SinkronControllers;
use crate::controllers::files::{
    CHUNK_SIZE, GetFileChunk, InitFileUpload, UploadFileChunk,
};

#[derive(Clone)]
pub struct SinkronPublicApi {
    config: PublicApiConfig,
    controller: Arc<SinkronControllers>,
    actor: SinkronHandle,
}

impl SinkronPublicApi {
    pub fn new(
        config: PublicApiConfig,
        controller: Arc<SinkronControllers>,
        actor: SinkronHandle,
    ) -> Self {
        Self {
            config,
            controller,
            actor,
        }
    }

    pub fn router(&self) -> Router {
        let cors = CorsLayer::new()
            .allow_origin(
                "http://localhost:1337".parse::<HeaderValue>().unwrap(),
            )
            .allow_methods(Any)
            .allow_headers(Any);

        let files_routes = Router::new()
            .route("/init_file_upload", post(init_file_upload))
            .route(
                "/upload_file_chunk",
                post(upload_file_chunk)
                    .layer(DefaultBodyLimit::max(CHUNK_SIZE as usize)),
            )
            .route("/get_file_chunk", post(get_file_chunk))
            .layer(middleware::from_fn_with_state(
                self.clone(),
                header_auth_middleware,
            ))
            .with_state(self.clone());

        Router::new()
            .route("/sync", any(sync_handler))
            .nest("/files", files_routes)
            .layer(cors)
            .with_state(self.clone())
    }

    async fn auth(&self, token: &str) -> Result<String, SinkronError> {
        match &self.config.auth_url {
            Some(auth_url) => {
                let url = "".to_string() + auth_url + token;
                let req = reqwest::Client::new()
                    .post(url)
                    .send()
                    .await
                    .map_err(internal_error)?;
                if req.status() != reqwest::StatusCode::OK {
                    return Err(SinkronError::auth_failed(
                        "Authentication failed",
                    ));
                }
                let Ok(user) = req.text().await else {
                    return Err(SinkronError::auth_failed(
                        "Authentication failed",
                    ));
                };
                Ok(user)
            }
            None => Ok("anonymous".to_string()),
        }
    }

    async fn handle_connect(&self, mut websocket: WebSocket, query: SyncQuery) {
        let user_id = match self.auth(&query.token).await {
            Ok(user) => {
                debug!("sinkron: authorized client as {}", user);
                user
            }
            Err(err) => {
                debug!("sinkron: client authorization failed {:?}", err);
                let msg = ServerMessage::ConnectionError(err);
                let Some(str_msg) = serialize_with_channel_prefix(0, &msg)
                else {
                    return;
                };
                _ = websocket.send(Message::Text(str_msg.into())).await;
                return;
            }
        };
        self.actor
            .send(SinkronActorMessage::Connect(ConnectMessage {
                websocket,
                user_id,
            }))
            .expect("SinkronActor shoudn't exit");
    }
}

async fn header_auth_middleware(
    State(state): State<SinkronPublicApi>,
    req: Request,
    next: middleware::Next,
) -> Response {
    let Some(header) = get_header_value(&req, "x-sinkron-auth-token") else {
        return err_response(SinkronError::auth_failed(
            "Invalid user authorization token",
        ));
    };
    match state.auth(&header).await {
        Ok(user_id) => {
            // TODO req.extensions_mut().insert(user);
            next.run(req).await
        }
        Err(error) => err_response(error),
    }
}

#[derive(Deserialize)]
struct SyncQuery {
    token: String,
}

async fn sync_handler(
    ws: WebSocketUpgrade,
    Query(query): Query<SyncQuery>,
    State(sinkron): State<SinkronPublicApi>,
) -> Response {
    ws.on_upgrade(async move |ws| sinkron.handle_connect(ws, query).await)
}

async fn init_file_upload(
    State(state): State<SinkronPublicApi>,
    Json(payload): Json<InitFileUpload>,
) -> Response {
    // TODO check user permissions in collection
    let res = state.controller.files.init_file_upload(payload).await;
    json_response(res)
}

async fn upload_file_chunk(
    State(state): State<SinkronPublicApi>,
    Query(query): Query<UploadFileChunk>,
    body: Bytes,
) -> Response {
    // TODO check user permissions in collection
    let res = state.controller.files.upload_file_chunk(query, body).await;
    json_response(res)
}

async fn get_file_chunk(
    State(state): State<SinkronPublicApi>,
    Json(payload): Json<GetFileChunk>,
) -> Response {
    // TODO check user permissions in collection
    let res = state.controller.files.get_file_chunk(payload).await;
    bin_response(res)
}
