use std::sync::Arc;

use axum::extract::Request;
use axum::middleware;
use axum::response::Response;
use uuid::Uuid;

use web_common::error::RequestError;
use web_common::response_helpers::{err_response, get_header_value};

use crate::auth_controller::AuthController;

#[derive(Clone)]
pub struct CurrentUser {
    pub user_id: Uuid,
}

use std::future::Future;
use std::pin::Pin;

pub fn auth_middleware(
    controller: Arc<AuthController>,
    header_name: String,
) -> impl Fn(
    Request,
    middleware::Next,
) -> Pin<Box<dyn Future<Output = Response> + Send>>
+ Clone
+ Send
+ Sync
+ 'static {
    move |mut req: Request, next: middleware::Next| {
        let controller = controller.clone();
        let header_name = header_name.clone();

        Box::pin(async move {
            let Some(header) = get_header_value(&req, &header_name) else {
                return err_response(RequestError::auth_failed(
                    "Invalid user authorization token",
                ));
            };

            match controller.check_auth_token(header).await {
                Ok(user_id) => {
                    req.extensions_mut().insert(CurrentUser { user_id });
                    next.run(req).await
                }
                Err(error) => err_response(error),
            }
        })
    }
}
