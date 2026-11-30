use reqwest::header::{HeaderMap, HeaderValue};
use reqwest::{Body, Client, Response};
use serde::Deserialize;
use serde_json::json;
use uuid::Uuid;

const PHOTON_URL: &'static str = "http://localhost:80/api/";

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
    let res = send_api_reqwest("auth/issue_otp", None, payload).await;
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
    let res = send_api_reqwest("auth/verify_otp", None, payload).await;
    assert!(!res.status().is_success());
    // TODO check error should be BadRequest

    let url = "".to_string() + PHOTON_URL + "__testing__/last_otp";
    let last_otp_res = Client::new()
        .get(url)
        .send()
        .await
        .expect("Couldn't send reqwest");
    assert!(last_otp_res.status().is_success());
    let last_otp = last_otp_res.text().await.expect("Couldn't get last otp");

    // Valid password should return auth token & user profile
    let payload = json!({
        "id": otp.id,
        "password": last_otp,
        "client_string": "test"
    })
    .to_string();
    let res = send_api_reqwest("auth/verify_otp", None, payload).await;
    assert!(res.status().is_success());
    // TODO get token & user id

    // TODO get_profile with invalid token fails

    // TODO get_profile with valid token return profile

    // TODO sinkron_auth with invalid token

    // TODO sinkron_auth with valid token
}
