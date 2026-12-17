use rand::distr::{Alphanumeric, SampleString};
use reqwest::header::{HeaderMap, HeaderValue};
use reqwest::{Body, Client, Response, StatusCode};
use serde::Deserialize;
use serde_json::{Value, json};
use uuid::Uuid;

const PHOTON_URL: &'static str = "http://localhost:80/api";
const PHOTON_INTERNAL_URL: &'static str = "http://localhost:8080";

enum Method {
    Get,
    Post,
}

async fn send_api_reqwest<T: Into<Body>>(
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

#[derive(Deserialize)]
struct Otp {
    pub id: String,
    pub email: String,
}

#[tokio::test]
async fn test_auth() {
    let rand_str = Alphanumeric
        .sample_string(&mut rand::rng(), 6)
        .to_lowercase();
    let email = format!("{rand_str}@test.ru");

    // Issue an OTP
    let payload = json!({ "email": email }).to_string();
    let res = send_api_reqwest(
        Method::Post,
        &format!("{PHOTON_URL}/auth/issue_otp"),
        None,
        Some(payload),
    )
    .await;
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
    let res = send_api_reqwest(
        Method::Post,
        &format!("{PHOTON_URL}/auth/verify_otp"),
        None,
        Some(payload),
    )
    .await;
    assert!(!res.status().is_success());
    let val = res.json::<Value>().await.expect("Couldn't parse response");
    assert_eq!(
        val["error"]["code"].as_str().expect("Couldn't get code"),
        "unprocessable_content"
    );

    // Get last OTP for testing
    let last_otp_res = Client::new()
        .get(format!("{PHOTON_INTERNAL_URL}/last_otp"))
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
    let res = send_api_reqwest(
        Method::Post,
        &format!("{PHOTON_URL}/auth/verify_otp"),
        None,
        Some(payload),
    )
    .await;
    assert!(res.status().is_success());
    let val = res.json::<Value>().await.expect("Couldn't parse response");
    let token = val["token"].as_str().expect("Couldn't get token");
    let user_id = val["user"]["id"].as_str().expect("Couldn't get user id");

    let invalid_token = Uuid::new_v4().to_string();

    // Get profile with invalid token should fail
    let res = send_api_reqwest::<String>(
        Method::Get,
        &format!("{PHOTON_URL}/profile"),
        Some(&invalid_token),
        None,
    )
    .await;
    assert!(!res.status().is_success());
    let val = res.json::<Value>().await.expect("Couldn't parse response");
    assert_eq!(
        val["error"]["code"].as_str().expect("Couldn't get code"),
        "auth_failed"
    );

    // Get profile with valid token should return profile
    let res = send_api_reqwest::<String>(
        Method::Get,
        &format!("{PHOTON_URL}/profile"),
        Some(token),
        None,
    )
    .await;
    assert!(res.status().is_success());
    let val = res.json::<Value>().await.expect("Couldn't parse response");
    let profile_user_id = val["id"].as_str().expect("Couldn't get user id");
    assert_eq!(user_id, profile_user_id);

    // sinkron_auth with invalid token should fail
    let res = send_api_reqwest::<String>(
        Method::Post,
        &format!("{PHOTON_INTERNAL_URL}/sinkron_auth/{invalid_token}"),
        None,
        None,
    )
    .await;
    assert_eq!(res.status(), StatusCode::UNAUTHORIZED);

    // sinkron_auth with valid token should return user_id
    let res = send_api_reqwest::<String>(
        Method::Post,
        &format!("{PHOTON_INTERNAL_URL}/sinkron_auth/{token}"),
        None,
        None,
    )
    .await;
    assert!(res.status().is_success());
    let text = res.text().await.expect("Couldn't read text");
    assert_eq!(user_id, text);
}
