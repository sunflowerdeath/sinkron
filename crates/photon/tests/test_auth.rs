use reqwest::header::{HeaderMap, HeaderValue};
use reqwest::{Body, Client, Response};
use serde::Deserialize;
use serde_json::json;
use uuid::Uuid;

const PHOTON_URL: &'static str = "http://localhost:80";

async fn send_api_reqwest<T: Into<Body>>(
    url: &str,
    auth_token: Option<&str>,
    payload: T,
) -> Response {
    let mut headers = HeaderMap::new();
    headers
        .insert("content-type", HeaderValue::from_static("application/json"));
    headers.insert("accept", HeaderValue::from_static("application/json"));
    if let Some(token) = auth_token {
        headers.insert(
            "x-sinkron-auth-token",
            HeaderValue::from_str(token).unwrap(),
        );
    }
    let client = Client::new();
    let url = "".to_string() + PHOTON_URL + url;
    let res = client.post(url).headers(headers).body(payload).send().await;
    res.expect("Couldn't send reqwest")
}

#[derive(Deserialize)]
struct Otp {
    pub id: String,
    pub email: String,
}

#[tokio::test]
async fn test_auth() {
    // Issue an OTP
    let email = "test@test.ru";
    let payload = json!({ "email": email }).to_string();
    let res = send_api_reqwest("/auth/issue_otp", None, payload).await;
    assert!(res.status().is_success());
    let otp = res.json::<Otp>().await.expect("Couldn't parse response");
    assert_eq!(otp.email, email);

    // Invalid password should be rejected
    let payload = json!({
        "id": otp.id,
        "password": Uuid::new_v4().to_string(),
        "client_string": "test"
    })
    .to_string();
    let res = send_api_reqwest("/auth/verify_otp", None, payload).await;
    assert!(!res.status().is_success());
    // error should be BadRequest

    // accepts valid code & returns user & collection
    let payload = json!({
        "id": otp.id,
        "password": Uuid::new_v4().to_string(), // TODO valid code??
        "client_string": "test"
    })
    .to_string();
    let res = send_api_reqwest("/auth/verify_otp", None, payload).await;
    assert!(res.status().is_success());
    // get token

    // get_profile with invalid token fails

    // get_profile with valid token return profile

    // sinkron_auth with invalid token

    // sinkron_auth with valid token
}
