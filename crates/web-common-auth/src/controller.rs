use std::sync::Arc;

use chrono::{Duration, Utc};
use diesel::prelude::*;
use diesel_async::RunQueryDsl;
use rand::RngExt;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use web_common::db::{DbConnection, DbConnectionManager};
use web_common::email::{EmailSender, SendEmailProps};
use web_common::error::{RequestError, internal_error};

use crate::models;
use crate::schema;

const OTP_MAX_ATTEMPTS: i16 = 3;
const OTP_EXPIRATION_DURATION: Duration = Duration::minutes(30);

#[derive(Deserialize)]
pub struct VerifyOtp {
    pub id: Uuid,
    pub password: String,
    pub client_string: String,
}

#[derive(Serialize)]
pub struct IssueOtpResponse {
    pub id: Uuid,
    pub email: String,
}

#[derive(Serialize)]
pub struct Session {
    pub is_current: bool,
    pub last_active: chrono::DateTime<chrono::Utc>,
    pub from: Option<String>,
    pub client_string: String,
}

fn validate_email(_email: &str) -> bool {
    // TODO
    true
}

pub struct AuthController {
    db: DbConnectionManager,
    email_sender: Arc<dyn EmailSender>,
}

impl AuthController {
    pub fn new(
        db: DbConnectionManager,
        email_sender: Arc<dyn EmailSender>,
    ) -> Self {
        Self { db, email_sender }
    }

    // For testing only
    pub async fn last_otp(&self) -> Result<String, RequestError> {
        let mut conn = self.db.get().await.map_err(internal_error)?;
        let otp = schema::otps::table
            .order(schema::otps::created_at.desc())
            .select(models::Otp::as_select())
            .first(&mut conn)
            .await
            .map_err(|err| match err {
                diesel::NotFound => RequestError::not_found("Code not found."),
                err => RequestError::internal(&err.to_string()),
            })?;
        Ok(otp.code)
    }

    pub async fn issue_otp(
        &self,
        email: String,
    ) -> Result<IssueOtpResponse, RequestError> {
        if !validate_email(&email) {
            return Err(RequestError::bad_request("Invalid email address"));
        }

        let code = {
            let mut rng = rand::rng();
            let code = rng.random_range(0..1_000_000);
            format!("{:06}", code)
        };
        let html =
            format!("Enter this code on the sign-in page:<br/><b>{code}</b>")
                .to_string();
        let text =
            format!("Enter this code on the sign-in page:\n{code}").to_string();

        let send_props = SendEmailProps {
            from: None,
            sender: "Photon".to_string(),
            to: email.clone(),
            subject: "Photon Verification Code".to_string(),
            text,
            html,
        };
        let send_res = self.email_sender.send(send_props).await;

        if let Err(_send_err) = send_res {
            // TODO log send err
            return Err(RequestError::internal("Couldn't send email"));
        }

        let mut conn = self.db.get().await.map_err(internal_error)?;
        let id = Uuid::new_v4();
        let new_otp = models::NewOtp { id, code, email };
        let otp = diesel::insert_into(schema::otps::table)
            .values(&new_otp)
            .returning(models::Otp::as_returning())
            .get_result(&mut conn)
            .await
            .map_err(internal_error)?;

        Ok(IssueOtpResponse {
            id: otp.id,
            email: otp.email,
        })
    }

    pub async fn verify_otp(
        &self,
        props: VerifyOtp,
    ) -> Result<models::Otp, RequestError> {
        let VerifyOtp {
            id,
            password,
            client_string,
        } = props;

        let mut conn = self.db.get().await.map_err(internal_error)?;

        // find otp
        let otp = schema::otps::table
            .find(id)
            .select(models::Otp::as_select())
            .first(&mut conn)
            .await
            .map_err(|err| match err {
                diesel::NotFound => RequestError::not_found(
                    "Code not found. Generate new code.",
                ),
                err => RequestError::internal(&err.to_string()),
            })?;

        // check if otp is expired
        let now = Utc::now();
        let expires_at = otp.created_at + OTP_EXPIRATION_DURATION;
        if expires_at < now {
            self.delete_otp(&mut conn, &id).await?;
            return Err(RequestError::unprocessable(
                "Code is expired. Generate new code.",
            ));
        }

        // check code
        if otp.code != password {
            if otp.attempts + 1 >= OTP_MAX_ATTEMPTS {
                self.delete_otp(&mut conn, &id).await?;
                return Err(RequestError::unprocessable(
                    "Too many incorrect attempts. Generate new code.",
                ));
            } else {
                diesel::update(schema::otps::table)
                    .filter(schema::otps::id.eq(&id))
                    .set(schema::otps::attempts.eq(otp.attempts + 1))
                    .execute(&mut conn)
                    .await
                    .map_err(internal_error)?;
            }
            return Err(RequestError::unprocessable("Incorrect code."));
        }

        self.delete_otp(&mut conn, &id).await?;
        Ok(otp)
    }

    pub async fn create_auth_token(
        &self,
        user_id: Uuid,
        client_string: String,
    ) -> Result<models::AuthToken, RequestError> {
        let mut conn = self.db.get().await.map_err(internal_error)?;

        let token_value = Uuid::new_v4();
        let new_token = models::NewAuthToken {
            token: token_value,
            user_id,
            client_string,
        };
        let token = diesel::insert_into(schema::auth_tokens::table)
            .values(&new_token)
            .returning(models::AuthToken::as_returning())
            .get_result(&mut conn)
            .await
            .map_err(internal_error)?;

        // TODO
        // this.#deleteExpiredTokens(models, userId)
        // this.#deleteTokensOverLimit(models, userId)

        Ok(token)
    }

    pub async fn delete_other_auth_tokens(
        &self,
        user_id: Uuid,
        token: Uuid,
    ) -> Result<(), RequestError> {
        let mut conn = self.db.get().await.map_err(internal_error)?;
        let _ = diesel::delete(schema::auth_tokens::table)
            .filter(schema::auth_tokens::user_id.eq(user_id))
            .filter(schema::auth_tokens::token.ne(token))
            .execute(&mut conn)
            .await
            .map_err(internal_error)?;
        Ok(())
    }

    pub async fn get_active_sessions(
        &self,
        user_id: Uuid,
        token: Uuid,
    ) -> Result<Vec<Session>, RequestError> {
        let mut conn = self.db.get().await.map_err(internal_error)?;

        // await this.#deleteExpiredTokens(models, userId)

        let tokens = schema::auth_tokens::table
            .filter(schema::auth_tokens::user_id.eq(user_id))
            .order_by(schema::auth_tokens::last_access.desc())
            .load::<models::AuthToken>(&mut conn)
            .await
            .map_err(internal_error)?;

        let sessions = tokens
            .into_iter()
            .map(|t| Session {
                last_active: t.last_access,
                from: None,
                client_string: t.client_string,
                is_current: t.token == token,
            })
            .collect();

        Ok(sessions)
    }

    pub async fn check_auth_token(
        &self,
        token: String,
    ) -> Result<Uuid, RequestError> {
        // TODO check stuff like expired etc

        let Ok(token_uuid) = Uuid::parse_str(&token) else {
            return Err(RequestError::auth_failed("Invalid auth token"));
        };

        let mut conn = self.db.get().await.map_err(internal_error)?;
        let token = schema::auth_tokens::table
            .filter(schema::auth_tokens::token.eq(token_uuid))
            .select(models::AuthToken::as_select())
            .first(&mut conn)
            .await
            .map_err(|err| match err {
                diesel::NotFound => {
                    RequestError::auth_failed("Invalid auth token.")
                }
                err => RequestError::internal(&err.to_string()),
            })?;
        Ok(token.user_id)
    }

    // Helpers

    async fn delete_otp(
        &self,
        conn: &mut DbConnection,
        id: &Uuid,
    ) -> Result<(), RequestError> {
        let _ = diesel::delete(schema::otps::table)
            .filter(schema::otps::id.eq(id))
            .execute(conn)
            .await
            .map_err(internal_error)?;
        Ok(())
    }
}
