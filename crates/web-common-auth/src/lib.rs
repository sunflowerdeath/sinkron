pub mod middleware;
pub mod models;
mod schema;
pub mod service;

use diesel_migrations::{EmbeddedMigrations, embed_migrations};
pub const MIGRATIONS: EmbeddedMigrations = embed_migrations!();
