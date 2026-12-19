pub mod auth_controller;
pub mod auth_middleware;
pub mod models;
mod schema;

use diesel_migrations::{EmbeddedMigrations, embed_migrations};

pub const MIGRATIONS: EmbeddedMigrations = embed_migrations!();
