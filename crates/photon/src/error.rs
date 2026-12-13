use std::fmt;

use serde::Serialize;

#[derive(Serialize)]
#[serde(rename_all = "snake_case")]
pub enum ErrorCode {
    // Invalid request format
    BadRequest,
    // User could not be authenticated, connection should be closed
    AuthFailed,
    // User doesn't have permission to perform the operation
    Forbidden,
    // Operation cannot be performed
    UnprocessableContent,
    // Requested entity not found
    NotFound,
    // Unexpected error
    InternalServerError,
}

#[derive(Serialize)]
pub struct RequestError {
    pub code: ErrorCode,
    pub message: String,
}

impl RequestError {
    pub fn bad_request(msg: &str) -> Self {
        Self {
            code: ErrorCode::BadRequest,
            message: msg.to_string(),
        }
    }
    pub fn auth_failed(msg: &str) -> Self {
        Self {
            code: ErrorCode::AuthFailed,
            message: msg.to_string(),
        }
    }
    pub fn not_found(msg: &str) -> Self {
        Self {
            code: ErrorCode::NotFound,
            message: msg.to_string(),
        }
    }
    pub fn forbidden(msg: &str) -> Self {
        Self {
            code: ErrorCode::Forbidden,
            message: msg.to_string(),
        }
    }
    pub fn internal(msg: &str) -> Self {
        Self {
            code: ErrorCode::InternalServerError,
            message: msg.to_string(),
        }
    }
    pub fn unprocessable(msg: &str) -> Self {
        Self {
            code: ErrorCode::UnprocessableContent,
            message: msg.to_string(),
        }
    }
}

impl fmt::Display for RequestError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let code_str = match self.code {
            ErrorCode::BadRequest => "Bad Request",
            ErrorCode::AuthFailed => "Auth Failed",
            ErrorCode::NotFound => "Not found",
            ErrorCode::Forbidden => "Forbidden",
            ErrorCode::UnprocessableContent => "Unprocessable Content",
            ErrorCode::InternalServerError => "Internal Server Error",
        };
        write!(f, "{}: {}", code_str, self.message)
    }
}

/// Utility function for mapping any error into an Internal Server Error
pub fn internal_error<E>(err: E) -> RequestError
where
    E: std::error::Error,
{
    RequestError {
        code: ErrorCode::InternalServerError,
        message: err.to_string(),
    }
}

pub fn internal_error_with_msg<E>(msg: &str) -> impl FnOnce(E) -> RequestError
where
    E: std::error::Error,
{
    let msg = msg.to_owned(); // move an owned String into the closure
    move |err| RequestError {
        code: ErrorCode::InternalServerError,
        message: format!("{msg}: {err}"),
    }
}
