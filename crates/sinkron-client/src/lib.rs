use std::fmt;

use bytes::Bytes;
use reqwest::{
    Body, Response,
    header::{HeaderMap, HeaderValue},
};
use serde::{Deserialize, Serialize, de::DeserializeOwned};
use uuid::Uuid;

use sinkron_common::error::SinkronError;
use sinkron_common::types::{
    AddRemoveUserToGroup, Collection, CreateCollection, CreateDocument,
    CreateTrigger, DeleteDocument, DeleteTrigger, Document, GetDocument,
    GetFile, GetFileChunk, Group, Id, InitFileUpload, UpdateDocument, User,
};

#[derive(Debug)]
pub enum ClientError {
    RequestError(String),
    ResponseParseError(String),
    ServerError(SinkronError),
}

impl fmt::Display for ClientError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            ClientError::RequestError(message) => {
                write!(f, "Request error: {}", message)
            }
            ClientError::ResponseParseError(message) => {
                write!(f, "Response parse error: {}", message)
            }
            ClientError::ServerError(err) => {
                write!(f, "Server error: {}", err)
            }
        }
    }
}

fn serialize_payload<T: Serialize>(payload: T) -> Result<String, ClientError> {
    serde_json::to_string(&payload).map_err(|err| {
        ClientError::RequestError(
            "Couldn't serialize json payload: ".to_string() + &err.to_string(),
        )
    })
}

impl std::error::Error for ClientError {}

#[derive(Deserialize)]
struct SinkronErrorResponse {
    error: SinkronError,
}

pub struct SinkronClient {
    url: String,
    token: String,
    client: reqwest::Client,
}

impl SinkronClient {
    pub fn new(url: String, token: String) -> Self {
        let client = reqwest::Client::new();
        Self { url, token, client }
    }

    async fn send_request<T: Into<Body>>(
        &self,
        url: &str,
        body: Option<T>,
    ) -> Result<Response, ClientError> {
        let mut headers = HeaderMap::new();
        headers.insert(
            "content-type",
            HeaderValue::from_static("application/json"),
        );
        headers.insert("accept", HeaderValue::from_static("application/json"));
        headers.insert(
            "x-sinkron-api-token",
            HeaderValue::from_str(&self.token).unwrap(),
        );

        let url = format!("{}/{}", &self.url, url);
        let mut req = self.client.post(url).headers(headers);
        if let Some(body) = body {
            req = req.body(body);
        }
        let Ok(res) = req.send().await else {
            return Err(ClientError::RequestError(
                "Couldn't perform request".to_string(),
            ));
        };

        if res.status().is_success() {
            Ok(res)
        } else {
            let err = res.json::<SinkronErrorResponse>().await;
            match err {
                Ok(err) => Err(ClientError::ServerError(err.error)),
                Err(err) => Err(ClientError::ResponseParseError(format!(
                    "Couldn't parse response error: {}",
                    err.to_string()
                ))),
            }
        }
    }

    async fn send_json<T: Serialize, U: DeserializeOwned>(
        &self,
        url: &str,
        payload: T,
    ) -> Result<U, ClientError> {
        let body = serialize_payload(payload)?;
        let res = self.send_request(url, Some(body)).await?;
        res.json::<U>().await.map_err(|_| {
            ClientError::ResponseParseError(
                "Couldn't parse response json".to_string(),
            )
        })
    }

    async fn send_json_with_empty_response<T: Serialize>(
        &self,
        url: &str,
        payload: T,
    ) -> Result<(), ClientError> {
        let body = serialize_payload(payload)?;
        let _ = self.send_request(url, Some(body)).await?;
        Ok(())
    }

    pub async fn create_collection(
        &self,
        props: CreateCollection,
    ) -> Result<Collection, ClientError> {
        // TODO parse permissions ?
        self.send_json("create_collection", props).await
    }

    pub async fn get_collection(
        &self,
        id: String,
    ) -> Result<Collection, ClientError> {
        let props = Id { id };
        self.send_json("get_collection", props).await
    }

    pub async fn delete_collection(
        &self,
        id: String,
    ) -> Result<(), ClientError> {
        let props = Id { id };
        self.send_json_with_empty_response("delete_collection", props)
            .await
    }

    pub async fn create_collection_trigger(
        &self,
        props: CreateTrigger,
    ) -> Result<(), ClientError> {
        // TODO return trigger / uuid
        self.send_json_with_empty_response("create_collection_trigger", props)
            .await
    }

    pub async fn delete_collection_trigger(
        &self,
        props: DeleteTrigger,
    ) -> Result<(), ClientError> {
        self.send_json_with_empty_response("delete_collection_trigger", props)
            .await
    }

    pub async fn create_document(
        &self,
        props: CreateDocument,
    ) -> Result<Document, ClientError> {
        self.send_json("create_document", props).await
    }

    pub async fn get_document(
        &self,
        props: GetDocument,
    ) -> Result<Document, ClientError> {
        self.send_json("get_document", props).await
    }

    pub async fn update_document(
        &self,
        props: UpdateDocument,
    ) -> Result<Document, ClientError> {
        self.send_json("update_document", props).await
    }

    pub async fn delete_document(
        &self,
        props: DeleteDocument,
    ) -> Result<(), ClientError> {
        self.send_json_with_empty_response("delete_document", props)
            .await
    }

    pub async fn create_group(&self, id: String) -> Result<(), ClientError> {
        self.send_json_with_empty_response("create_group", Id { id })
            .await
    }

    pub async fn get_group(&self, id: String) -> Result<Group, ClientError> {
        self.send_json("get_group", Id { id }).await
    }

    pub async fn delete_group(&self, id: String) -> Result<(), ClientError> {
        self.send_json_with_empty_response("delete_group", Id { id })
            .await
    }

    pub async fn get_user(&self, id: String) -> Result<User, ClientError> {
        self.send_json("get_user", Id { id }).await
    }

    pub async fn add_user_to_group(
        &self,
        props: AddRemoveUserToGroup,
    ) -> Result<(), ClientError> {
        self.send_json_with_empty_response("add_user_to_group", props)
            .await
    }

    pub async fn remove_user_from_group(
        &self,
        props: AddRemoveUserToGroup,
    ) -> Result<(), ClientError> {
        self.send_json_with_empty_response("remove_user_from_group", props)
            .await
    }

    pub async fn remove_user_from_all_groups(
        &self,
        id: String,
    ) -> Result<(), ClientError> {
        self.send_json_with_empty_response(
            "remove_user_from_all_groups",
            Id { id },
        )
        .await
    }

    // TODO permissions
    // update_collection_permissions
    //
    // update_document_permissions

    pub async fn upload_file(
        &self,
        col_id: String,
        data: Bytes,
    ) -> Result<Uuid, ClientError> {
        let file_id = Uuid::new_v4();
        let size = data.len() as u64;
        let init = InitFileUpload {
            file_id,
            col_id: col_id.clone(),
            size,
            checksum: "".to_string(),
        };
        self.send_json_with_empty_response("init_file_upload", init)
            .await?;

        let chunks_count = calc_chunks_count(size);
        for chunk in 1..=chunks_count {
            let start = (chunk as usize - 1) * CHUNK_SIZE as usize;
            let end = std::cmp::min(start + CHUNK_SIZE as usize, size as usize);
            let chunk_data = data.slice(start..end);
            let url = format!(
                "upload_file_chunk?colId={}&fileId={}&chunkNumber={}",
                col_id, file_id, chunk
            );
            self.send_request(&url, Some(chunk_data)).await?;
        }

        Ok(file_id)
    }

    pub async fn get_file_chunk(
        &self,
        props: GetFileChunk,
    ) -> Result<Bytes, ClientError> {
        let body = serialize_payload(props)?;
        let res = self.send_request("get_file_chunk", Some(body)).await?;
        res.bytes().await.map_err(|_| {
            ClientError::ResponseParseError(
                "Couldn't get server response as raw bytes".to_string(),
            )
        })
    }

    pub async fn get_file(&self, props: GetFile) -> Result<Bytes, ClientError> {
        let body = serialize_payload(props)?;
        let res = self.send_request("get_file", Some(body)).await?;
        res.bytes().await.map_err(|_| {
            ClientError::ResponseParseError(
                "Couldn't get server response as raw bytes".to_string(),
            )
        })
    }
}

pub const CHUNK_SIZE: u64 = 5 * 1024 * 1024; // 5 Mb

fn calc_chunks_count(file_size: u64) -> u32 {
    file_size.div_ceil(CHUNK_SIZE) as u32
}
