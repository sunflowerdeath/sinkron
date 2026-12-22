use std::sync::Arc;
use std::sync::LazyLock;

use regex::Regex;
use uuid::Uuid;

use axum::{
    Json, Router,
    body::Bytes,
    extract::{
        DefaultBodyLimit, Path, Query, Request, State,
        ws::{Message, WebSocket, WebSocketUpgrade},
    },
    http::{HeaderName, HeaderValue, Method, header},
    middleware,
    response::Response,
    routing::{any, get, post},
};
use axum_extra::extract::cookie::CookieJar;
use log::debug;
use serde::Deserialize;
use tower_http::cors::{Any, CorsLayer};
use tower_http::set_header::SetResponseHeaderLayer;

use sinkron_common::error::{SinkronError, internal_error};
use sinkron_common::protocol::{ServerMessage, serialize_with_channel_prefix};
use sinkron_common::types::{
    GetFile, GetFileChunk, InitFileUpload, UploadFileChunk,
};
use web_common::helpers::{
    bin_response, err_response, get_header_value, json_response,
};

use crate::actors::sinkron::{
    ConnectMessage, SinkronActorMessage, SinkronHandle,
};
use crate::config::PublicApiConfig;
use crate::services::SinkronServices;
use crate::services::files::{CHUNK_SIZE, FileService};

#[derive(Clone)]
pub struct SinkronPublicApi {
    config: PublicApiConfig,
    services: Arc<SinkronServices>,
    actor: SinkronHandle,
}

impl SinkronPublicApi {
    pub fn new(
        config: PublicApiConfig,
        services: Arc<SinkronServices>,
        actor: SinkronHandle,
    ) -> Self {
        Self {
            config,
            services,
            actor,
        }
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
                HeaderName::from_static("x-sinkron-auth-token"),
            ])
            .allow_credentials(true);

        let cache_layer = SetResponseHeaderLayer::overriding(
            header::CACHE_CONTROL,
            HeaderValue::from_static("public, max-age=31536000, immutable"),
        );
        let files_routes = Router::new()
            .route("/init_file_upload", post(init_file_upload))
            .route(
                "/upload_file_chunk",
                post(upload_file_chunk)
                    .layer(DefaultBodyLimit::max(CHUNK_SIZE as usize)),
            )
            .route(
                "/get_file_chunk",
                post(get_file_chunk).layer(cache_layer.clone()),
            )
            .route("/{filename}", get(get_file).layer(cache_layer))
            .layer(middleware::from_fn_with_state(
                self.clone(),
                auth_middleware,
            ))
            .with_state(self.services.clone());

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

async fn auth_middleware(
    State(state): State<SinkronPublicApi>,
    mut req: Request,
    next: middleware::Next,
) -> Response {
    let token =
        if let Some(header) = get_header_value(&req, "x-sinkron-auth-token") {
            header
        } else if let cookies = CookieJar::from_headers(req.headers())
            && let Some(cookie) = cookies.get("sinkron-auth-token")
        {
            cookie.value().to_string()
        } else {
            return err_response(SinkronError::auth_failed(
                "Not provided authorization token",
            ));
        };

    match state.auth(&token).await {
        Ok(user_id) => {
            req.extensions_mut().insert(user_id);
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
    State(services): State<Arc<SinkronServices>>,
    Json(payload): Json<InitFileUpload>,
) -> Response {
    // TODO check user permissions in collection
    let res = services.files.init_file_upload(payload).await;
    json_response(res)
}

async fn upload_file_chunk(
    State(services): State<Arc<SinkronServices>>,
    Query(query): Query<UploadFileChunk>,
    body: Bytes,
) -> Response {
    // TODO check user permissions in collection
    let res = services.files.upload_file_chunk(query, body).await;
    json_response(res)
}

async fn get_file_chunk(
    State(services): State<Arc<SinkronServices>>,
    Json(payload): Json<GetFileChunk>,
) -> Response {
    // TODO check user permissions in collection
    let res = services.files.get_file_chunk(payload).await;
    bin_response(res)
}

static FILE_RE: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"^([^\s.]+)(?:\.([^\s.]+))?$").unwrap());

fn parse_filename(input: String) -> Option<Uuid> {
    let Some(captures) = FILE_RE.captures(&input) else {
        return None;
    };
    let filename = captures.get(1)?.as_str();
    match Uuid::parse_str(filename) {
        Ok(id) => Some(id),
        Err(_) => None,
    }
}

async fn get_file(
    State(services): State<Arc<SinkronServices>>,
    Path(filename): Path<String>,
) -> Response {
    let Some(file_id) = parse_filename(filename) else {
        return err_response(SinkronError::bad_request("Invalid filename"));
    };
    // TODO check user permissions in collection
    let props = GetFile {
        file_id,
        col_id: None,
    };
    FileService::get_file_stream_response(services.files.clone(), props).await
}
