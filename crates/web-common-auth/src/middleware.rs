use std::future::Future;
use std::pin::Pin;
use std::sync::Arc;

use axum::extract::Request;
use axum::middleware;
use axum::response::Response;
use axum_extra::extract::cookie::CookieJar;
use uuid::Uuid;

use web_common::error::RequestError;
use web_common::helpers::{err_response, get_header_value};

use crate::service::AuthService;

#[derive(Clone)]
pub struct CurrentUser {
    pub user_id: Uuid,
}

pub struct AuthMiddlewareProps {
    pub auth_service: Arc<AuthService>,
    pub header_name: Option<String>,
    pub cookie_name: Option<String>,
}

pub fn auth_middleware(
    props: AuthMiddlewareProps,
) -> impl Fn(
    Request,
    middleware::Next,
) -> Pin<Box<dyn Future<Output = Response> + Send>>
+ Clone
+ Send
+ Sync
+ 'static {
    let AuthMiddlewareProps {
        auth_service,
        header_name,
        cookie_name,
    } = props;
    move |mut req: Request, next: middleware::Next| {
        let auth_service = auth_service.clone();
        let header_name = header_name.clone();
        let cookie_name = cookie_name.clone();
        Box::pin(async move {
            let token = if let Some(header_name) = header_name
                && let Some(header) = get_header_value(&req, &header_name)
            {
                header
            } else if let Some(cookie_name) = cookie_name
                && let cookies = CookieJar::from_headers(req.headers())
                && let Some(cookie) = cookies.get(&cookie_name)
            {
                cookie.value().to_string()
            } else {
                return err_response(RequestError::auth_failed(
                    "Missing user authorization token",
                ));
            };
            match auth_service.check_auth_token(token).await {
                Ok(user_id) => {
                    req.extensions_mut().insert(CurrentUser { user_id });
                    next.run(req).await
                }
                Err(err) => err_response(err),
            }
        })
    }
}
