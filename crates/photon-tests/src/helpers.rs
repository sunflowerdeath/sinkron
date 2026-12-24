use reqwest::header::{HeaderMap, HeaderValue};
use reqwest::{Body, Client, Response, StatusCode};
use serde::Deserialize;
use serde_json::{Value, json};
use uuid::Uuid;

pub enum Method {
    Get,
    Post,
}

pub async fn send_api_reqwest<T: Into<Body>>(
    method: Method,
    url: &str,
    auth_token: Option<&str>,
    payload: Option<T>,
) -> Response {
    let client = Client::new();

    let mut req = match method {
        Method::Get => client.get(url),
        Method::Post => client.post(url),
    };

    let mut headers = HeaderMap::new();
    headers
        .insert("content-type", HeaderValue::from_static("application/json"));
    headers.insert("accept", HeaderValue::from_static("application/json"));
    if let Some(token) = auth_token {
        headers.insert(
            "x-photon-auth-token",
            HeaderValue::from_str(token).unwrap(),
        );
    }
    req = req.headers(headers);

    if let Some(payload) = payload {
        req = req.body(payload);
    }

    let res = req.send().await;
    res.expect("Couldn't send reqwest")
}

pub struct CreateTestUser {
    pub email: String,
    pub photon_url: String,
    pub photon_internal_url: String,
}

pub struct CreateTestUserResult {
    pub token: String,
    pub user_id: String,
}

pub async fn create_test_user(props: CreateTestUser) -> CreateTestUserResult {
    let CreateTestUser {
        email,
        photon_url,
        photon_internal_url,
    } = props;

    // Issue an otp
    let payload = json!({ "email": email }).to_string();
    let res = send_api_reqwest(
        Method::Post,
        &format!("{photon_url}/issue_otp"),
        None,
        Some(payload),
    )
    .await;
    assert!(res.status().is_success());
    let val = res.json::<Value>().await.expect("Couldn't parse response");
    let otp_id = val["id"].as_str().expect("Couldn't get otp id");

    // Get last otp
    let last_otp_res = Client::new()
        .get(format!("{photon_internal_url}/last_otp"))
        .send()
        .await
        .expect("Couldn't send reqwest");
    assert!(last_otp_res.status().is_success());
    let last_otp = last_otp_res.text().await.expect("Couldn't get last otp");

    // Auth by otp
    let payload = json!({
        "id": otp_id,
        "password": last_otp,
        "client_string": "test"
    })
    .to_string();
    let res = send_api_reqwest(
        Method::Post,
        &format!("{photon_url}/auth_by_otp"),
        None,
        Some(payload),
    )
    .await;
    assert!(res.status().is_success());
    let val = res.json::<Value>().await.expect("Couldn't parse response");
    let token = val["token"].as_str().expect("Couldn't get token");
    let user_id = val["user"]["id"].as_str().expect("Couldn't get user id");

    CreateTestUserResult {
        token: token.to_string(),
        user_id: user_id.to_string(),
    }
}
