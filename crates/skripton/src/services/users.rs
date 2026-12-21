use std::sync::Arc;

use diesel::prelude::*;
use diesel_async::RunQueryDsl;
use serde::Serialize;
use uuid::Uuid;

use sinkron_client::SinkronClient;
use sinkron_common::permissions::{Permissions, Role};
use sinkron_common::types::CreateCollection;
use web_common::db::{DbConnection, DbConnectionManager};
use web_common::email::validate_email;
use web_common::error::{RequestError, internal_error};
use web_common_auth::service::AuthService;

use crate::models;
use crate::repositories::users::create_user;
use crate::schema;

#[derive(Serialize)]
struct AuthResponse {
    token: String,
    user: UserProfile,
}

#[derive(Serialize)]
pub struct UserProfile {
    pub id: String,
}

pub struct UserService {
    db: DbConnectionManager,
    sinkron_client: Arc<SinkronClient>,
    auth_service: Arc<AuthService>,
}

impl UserService {
    pub fn new(
        db: DbConnectionManager,
        sinkron_client: Arc<SinkronClient>,
        auth_service: Arc<AuthService>,
    ) -> Self {
        Self {
            db,
            sinkron_client,
            auth_service,
        }
    }

    // Controllers

    pub async fn auth(
        &self,
        props: VerifyOtp,
    ) -> Result<AuthResponse, RequestError> {
        let mut conn = self.db.get().await.map_err(internal_error)?;
        let client_string = props.client_string.clone();
        let otp = self.auth_service.verify_otp(&mut conn, props).await?;
        let user = self.get_or_create_user(&mut conn, otp.email).await?;
        let token = self
            .auth_service
            .create_auth_token(&mut conn, user.id, client_string)
            .await?;
        Ok(AuthResponse {
            user: UserProfile {
                id: user.id.to_string(),
            },
            token: token.token.to_string(),
        })
    }

    pub async fn profile(&self, id: Uuid) -> Result<UserProfile, RequestError> {
        // TODO implement fetching profile
        Ok(UserProfile { id: id.to_string() })
    }

    // Helpers

    pub async fn get_or_create_user(
        &self,
        conn: &mut DbConnection,
        email: String,
    ) -> Result<models::User, RequestError> {
        let res = schema::users::table
            .filter(schema::users::email.eq(email.clone()))
            .select(models::User::as_select())
            .first(conn)
            .await
            .optional()
            .map_err(internal_error)?;
        match res {
            Some(user) => Ok(user),
            None => create_user(&mut conn, email).await,
        }
    }

    pub async fn create_user(
        &self,
        conn: &mut DbConnection,
        email: String,
    ) -> Result<models::User, RequestError> {
        if !validate_email(&email) {
            return Err(RequestError::bad_request("Invalid email address"));
        }

        let count: i64 = schema::users::table
            .filter(schema::users::email.eq(&email))
            .count()
            .get_result(conn)
            .await
            .map_err(internal_error)?;
        if count > 0 {
            return Err(RequestError::unprocessable(
                "User with this email already exists.",
            ));
        }

        let user_id = Uuid::new_v4();
        let new_user = models::NewUser {
            id: user_id,
            email,
            picture: "{}".to_string(),
        };
        let user = diesel::insert_into(schema::users::table)
            .values(&new_user)
            .returning(models::User::as_returning())
            .get_result(conn)
            .await
            .map_err(internal_error)?;

        /* TODO create default space
        let col = "spaces/:space_id".to_string() + &user_id.to_string();
        let user_role = Role::User {
            id: user_id.to_string(),
        };
        let permissions = Permissions {
            read: vec![user_role.clone()],
            create: vec![user_role.clone()],
            update: vec![user_role.clone()],
            delete: vec![user_role],
        };
        self.sinkron_client
            .create_collection(CreateCollection {
                id: col.clone(),
                is_ref: false,
                // TODO adjust later
                storage_limit: 100 * 1024 * 1024, // 100Mb
                permissions: permissions.to_string(),
            })
            .await
            .map_err(internal_error)?;
        */

        Ok(user)
    }
}
