use base64::prelude::*;
use bytes::Bytes;
use loro::{ExportMode, LoroDoc};
use rand::Rng;
use uuid::Uuid;

use sinkron_client::{ClientError, SinkronClient};
use sinkron_common::error::SinkronError;
use sinkron_common::permissions::Permissions;
use sinkron_common::types::{
    AddRemoveUserToGroup, Collection, CreateCollection, CreateDocument,
    CreateTrigger, DeleteDocument, DeleteTrigger, Document, GetDocument,
    GetFile, GetFileChunk, Group, TriggerEvent, TriggerPayload, UpdateDocument,
    User,
};

const API_URL: &'static str = "http://localhost:3000/api";
const API_TOKEN: &'static str = "SINKRON_API_TOKEN";

const INVALID_API_URL: &'static str = "http://invalid_url";
const INVALID_API_TOKEN: &'static str = "INVALID_API_TOKEN";

fn new_test_doc() -> LoroDoc {
    let doc = LoroDoc::new();
    doc.get_text("text").insert(0, "Hello!").unwrap();
    doc
}

fn serialize_doc(doc: &LoroDoc) -> String {
    let snapshot = doc.export(loro::ExportMode::Snapshot).unwrap();
    BASE64_STANDARD.encode(snapshot)
}

#[tokio::test]
async fn test_auth() {
    let client =
        SinkronClient::new(INVALID_API_URL.to_string(), API_TOKEN.to_string());
    let res = client
        .create_collection(CreateCollection {
            id: Uuid::new_v4().to_string(),
            is_ref: false,
            permissions: Permissions::empty().to_string(),
            storage_limit: 0,
        })
        .await;
    assert!(matches!(res, Err(ClientError::RequestError(_))));

    let client =
        SinkronClient::new(API_URL.to_string(), INVALID_API_TOKEN.to_string());
    let res = client
        .create_collection(CreateCollection {
            id: Uuid::new_v4().to_string(),
            is_ref: false,
            permissions: Permissions::empty().to_string(),
            storage_limit: 0,
        })
        .await;
    assert!(matches!(
        res,
        Err(ClientError::ServerError(SinkronError::AuthFailed { .. }))
    ));
}

#[tokio::test]
async fn test_collections() {
    let client = SinkronClient::new(API_URL.to_string(), API_TOKEN.to_string());

    let col = Uuid::new_v4().to_string();

    // create collection
    let res = client
        .create_collection(CreateCollection {
            id: col.clone(),
            is_ref: false,
            permissions: Permissions::empty().to_string(),
            storage_limit: 0,
        })
        .await;
    assert!(matches!(
        res,
        Ok(Collection {
            id,
            colrev: 0,
            is_ref: false,
            ..
        }) if id == col
    ));

    // create duplicate col
    let res = client
        .create_collection(CreateCollection {
            id: col.clone(),
            is_ref: false,
            permissions: Permissions::empty().to_string(),
            storage_limit: 0,
        })
        .await;
    assert!(matches!(
        res,
        Err(ClientError::ServerError(
            SinkronError::UnprocessableContent { .. }
        ))
    ));

    // get collection
    let res = client.get_collection(col.clone()).await;
    assert!(matches!(
        res,
        Ok(Collection {
            id,
            colrev: 0,
            is_ref: false,
            ..
        }) if id == col
    ));

    // TODO not implemented
    // delete collection
    // let res = client.delete_collection(col.clone()).await;
    // assert!(res.is_ok());

    // not found
    let res = client.get_collection("not_found".to_string()).await;
    assert!(matches!(
        res,
        Err(ClientError::ServerError(SinkronError::NotFound { .. }))
    ));
}

#[tokio::test]
async fn test_documents() {
    let client = SinkronClient::new(API_URL.to_string(), API_TOKEN.to_string());

    let col = Uuid::new_v4().to_string();

    // create collection
    let res = client
        .create_collection(CreateCollection {
            id: col.clone(),
            is_ref: false,
            permissions: Permissions::empty().to_string(),
            storage_limit: 0,
        })
        .await;
    assert!(res.is_ok());

    // create document
    let id = Uuid::new_v4();
    let loro_doc = new_test_doc();
    let content = serialize_doc(&loro_doc);

    let res = client
        .create_document(CreateDocument {
            id,
            col: col.clone(),
            content: content.clone(),
            files: Vec::new(),
            permissions: None,
        })
        .await;
    let doc = res.expect("Couldn't create document");
    assert!(matches!(
        doc,
        Document {
            id: an_id,
            col: a_col,
            ..
        } if id == an_id && col == a_col
    ));

    // create duplicate document
    let res = client
        .create_document(CreateDocument {
            id,
            col: col.clone(),
            content,
            files: Vec::new(),
            permissions: None,
        })
        .await;
    assert!(matches!(
        res,
        Err(ClientError::ServerError(SinkronError::DuplicateDocumentId))
    ));

    // get document
    let res = client
        .get_document(GetDocument {
            id,
            col: col.clone(),
        })
        .await;
    let doc = res.expect("Couldn't get document");
    assert!(matches!(
        doc,
        Document {
            id: an_id,
            col: a_col,
            ..
        } if id == an_id && col == a_col
    ));

    // not found document id
    let res = client
        .get_document(GetDocument {
            id: Uuid::new_v4(), // <- not found id
            col: col.clone(),
        })
        .await;
    assert!(matches!(
        res,
        Err(ClientError::ServerError(SinkronError::NotFound { .. }))
    ));

    // not found col
    let res = client
        .get_document(GetDocument {
            id,
            col: Uuid::new_v4().to_string(), // <- not found col
        })
        .await;
    assert!(matches!(
        res,
        Err(ClientError::ServerError(SinkronError::NotFound { .. }))
    ));

    // update document

    let vv = loro_doc.oplog_vv();
    loro_doc.get_text("update").insert(0, "Update!").unwrap();
    let update = loro_doc.export(ExportMode::updates(&vv)).unwrap();
    let serialized_update = BASE64_STANDARD.encode(update);

    let res = client
        .update_document(UpdateDocument {
            id,
            col: col.clone(),
            content_update: Some(serialized_update.clone()),
            files_update: None,
        })
        .await;
    let updated_doc = res.expect("Couldn't update document");
    // TODO check document is updated?
    assert!(matches!(
        updated_doc,
        Document {
            id: an_id,
            col: a_col,
            ..
        } if id == an_id && col == a_col
    ));

    // delete
    let res = client
        .delete_document(DeleteDocument {
            id,
            col: col.clone(),
        })
        .await;
    assert!(res.is_ok());
    let deleted_doc = res.expect("Couldn't delete document");
    assert!(matches!(
        deleted_doc,
        Document {
            id: an_id,
            content: None,
            ..
        } if id == an_id
    ));

    // delete already deleted
    let res = client
        .delete_document(DeleteDocument {
            id,
            col: col.clone(),
        })
        .await;
    assert!(matches!(
        res,
        Err(ClientError::ServerError(
            SinkronError::DocumentAlreadyDeleted { .. }
        ))
    ));

    // update deleted
    let res = client
        .update_document(UpdateDocument {
            id,
            col,
            content_update: Some(serialized_update),
            files_update: None,
        })
        .await;
    assert!(matches!(
        res,
        Err(ClientError::ServerError(
            SinkronError::DocumentAlreadyDeleted { .. }
        ))
    ));
}

#[tokio::test]
async fn test_groups() {
    let client = SinkronClient::new(API_URL.to_string(), API_TOKEN.to_string());

    // create group
    let res = client.create_group("group".to_string()).await;
    assert!(res.is_ok());

    // add user to group
    let res = client
        .add_user_to_group(AddRemoveUserToGroup {
            user: "user".to_string(),
            group: "group".to_string(),
        })
        .await;
    assert!(res.is_ok());

    // get group
    let res = client.get_group("group".to_string()).await;
    assert!(matches!(
        res,
        Ok(Group {
            id: an_id,
            members
        }) if an_id == "group" && members == ["user".to_string()]
    ));

    // get user
    let res = client.get_user("user".to_string()).await;
    assert!(matches!(
        res,
        Ok(User {
            id: an_id,
            groups
        }) if an_id == "user" && groups == ["group".to_string()]
    ));

    // remove user from group
    let res = client
        .remove_user_from_group(AddRemoveUserToGroup {
            user: "user".to_string(),
            group: "group".to_string(),
        })
        .await;
    assert!(res.is_ok());

    // remove user from all groups
    let res = client.remove_user_from_all_groups("user".to_string()).await;
    assert!(res.is_ok());

    // delete group
    let res = client.delete_group("group".to_string()).await;
    assert!(res.is_ok());
}

#[tokio::test]
async fn test_files() {
    let client = SinkronClient::new(API_URL.to_string(), API_TOKEN.to_string());

    let col = Uuid::new_v4().to_string();

    // create collection
    let res = client
        .create_collection(CreateCollection {
            id: col.clone(),
            is_ref: false,
            permissions: Permissions::empty().to_string(),
            storage_limit: 10 * 1024 * 1024, // 10Mb
        })
        .await;
    assert!(res.is_ok());

    let file_size = 1024 * 1024 * 7; // 7 Mb
    let file_data = {
        let mut data = vec![0u8; file_size];
        rand::rng().fill_bytes(&mut data);
        Bytes::from(data)
    };

    // upload file
    let res = client.upload_file(col.clone(), file_data.clone()).await;
    println!("{:?}", res);
    assert!(res.is_ok());
    let file_id = res.expect("Couldn't get file id");

    // create document with file
    let id = Uuid::new_v4();
    let loro_doc = new_test_doc();
    let content = serialize_doc(&loro_doc);

    let res = client
        .create_document(CreateDocument {
            id,
            col: col.clone(),
            content: content.clone(),
            files: vec![file_id],
            permissions: None,
        })
        .await;
    let doc = res.expect("Couldn't create document");
    assert!(matches!(
        doc,
        Document {
            files: doc_files,
            ..
        } if doc_files[0].id == file_id
    ));

    // get file chunk
    let res = client
        .get_file_chunk(GetFileChunk {
            file_id,
            col_id: Some(col.clone()),
            chunk_number: 1,
        })
        .await;
    let chunk_data = res.expect("Couldn't get file chunk");
    assert!(
        chunk_data == &file_data.slice(0..5 * 1024 * 1024),
        "Chunk data doesn't match"
    );

    // get file (full)
    let res = client
        .get_file(GetFile {
            file_id,
            col_id: Some(col.clone()),
        })
        .await;
    let response_file_data = res.expect("Couldn't get file");
    assert!(response_file_data == &file_data, "File data doesn't match");
}

async fn create_doc(
    client: &SinkronClient,
    col: String,
    id: Uuid,
    content: &LoroDoc,
) -> Document {
    let res = client
        .create_document(CreateDocument {
            id,
            col: col.clone(),
            content: serialize_doc(&content),
            files: Vec::new(),
            permissions: None,
        })
        .await;
    res.expect("Couldn't create document")
}
async fn update_doc(
    client: &SinkronClient,
    col: String,
    id: Uuid,
    update: Vec<u8>,
) -> Document {
    let serialized_update = BASE64_STANDARD.encode(update);
    let res = client
        .update_document(UpdateDocument {
            id,
            col: col.clone(),
            content_update: Some(serialized_update.clone()),
            files_update: None,
        })
        .await;
    res.expect("Couldn't update document")
}
async fn delete_doc(client: &SinkronClient, col: String, id: Uuid) -> Document {
    let res = client
        .delete_document(DeleteDocument {
            id,
            col: col.clone(),
        })
        .await;
    res.expect("Couldn't delete document")
}

const TRIGGER_URL: &'static str = "http://hooks_test/trigger";
const CHECK_TRIGGER_URL: &'static str = "http://localhost:3001/check_trigger";

async fn check_trigger() -> TriggerPayload {
    // Wait before checking because trigger might have a delay
    tokio::time::sleep(tokio::time::Duration::from_millis(75)).await;
    reqwest::get(CHECK_TRIGGER_URL)
        .await
        .expect("Couldn't check trigger")
        .json()
        .await
        .expect("Couldn't check trigger")
}

#[tokio::test]
async fn test_triggers() {
    let client = SinkronClient::new(API_URL.to_string(), API_TOKEN.to_string());

    let col = Uuid::new_v4().to_string();

    // create collection
    let res = client
        .create_collection(CreateCollection {
            id: col.clone(),
            is_ref: false,
            permissions: Permissions::empty().to_string(),
            storage_limit: 10 * 1024 * 1024, // 10Mb
        })
        .await;
    assert!(res.is_ok());

    // create triggers
    let create_trigger = client
        .create_collection_trigger(CreateTrigger {
            col_id: col.clone(),
            event: TriggerEvent::Create,
            url: TRIGGER_URL.to_string(),
        })
        .await
        .expect("Couldn't create trigger");

    let update_trigger = client
        .create_collection_trigger(CreateTrigger {
            col_id: col.clone(),
            event: TriggerEvent::Update,
            url: TRIGGER_URL.to_string(),
        })
        .await
        .expect("Couldn't create trigger");

    let delete_trigger = client
        .create_collection_trigger(CreateTrigger {
            col_id: col.clone(),
            event: TriggerEvent::Delete,
            url: TRIGGER_URL.to_string(),
        })
        .await
        .expect("Couldn't create trigger");

    // create document
    let id = Uuid::new_v4();
    let loro_doc = new_test_doc();
    create_doc(&client, col.clone(), id, &loro_doc).await;

    let trigger = check_trigger().await;
    assert_eq!(trigger.doc_id, id);
    assert_eq!(trigger.col_id, col);
    assert_eq!(trigger.event, TriggerEvent::Create);

    // update document
    let vv = loro_doc.oplog_vv();
    loro_doc.get_text("update").insert(0, "Update!").unwrap();
    let update = loro_doc.export(ExportMode::updates(&vv)).unwrap();
    update_doc(&client, col.clone(), id, update).await;

    let trigger = check_trigger().await;
    assert_eq!(trigger.doc_id, id);
    assert_eq!(trigger.col_id, col);
    assert_eq!(trigger.event, TriggerEvent::Update);

    // delete document
    delete_doc(&client, col.clone(), id).await;

    let trigger = check_trigger().await;
    assert_eq!(trigger.doc_id, id);
    assert_eq!(trigger.col_id, col);
    assert_eq!(trigger.event, TriggerEvent::Delete);

    // delete triggers
    client
        .delete_collection_trigger(DeleteTrigger {
            col_id: col.clone(),
            id: create_trigger.id,
        })
        .await
        .expect("Couldn't delete trigger");
    client
        .delete_collection_trigger(DeleteTrigger {
            col_id: col.clone(),
            id: update_trigger.id,
        })
        .await
        .expect("Couldn't delete trigger");
    client
        .delete_collection_trigger(DeleteTrigger {
            col_id: col.clone(),
            id: delete_trigger.id,
        })
        .await
        .expect("Couldn't delete trigger");
}
