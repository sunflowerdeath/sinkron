use std::path::Path;

use base64::prelude::*;
use bytes::Bytes;
use chrono::NaiveDate;
use loro::{LoroDoc, LoroValue};
use rand::distr::weighted::WeightedIndex;
use rand::prelude::*;
use tokio::fs;
use tokio::io;
use uuid;

use photon_tests::helpers::{CreateTestUser, create_test_user};
use sinkron_client::SinkronClient;
use sinkron_common::types::CreateDocument;

const PHOTON_URL: &'static str = "http://localhost:80";
const PHOTON_INTERNAL_URL: &'static str = "http://localhost:8080";

const SINKRON_API_URL: &'static str = "http://localhost:3333/api";
const SINKRON_API_TOKEN: &'static str = "SINKRON_API_TOKEN";

const TEST_USER_EMAIL: &'static str = "test@test.com";

async fn read_dir_files<P: AsRef<Path>>(dir_path: P) -> io::Result<Vec<Bytes>> {
    let mut entries = fs::read_dir(dir_path).await?;
    let mut results = Vec::new();
    while let Some(entry) = entries.next_entry().await? {
        let path = entry.path();
        if entry.file_type().await?.is_file() {
            let contents = fs::read(&path).await?;
            results.push(contents.into());
        }
    }
    Ok(results)
}

fn generate_user_photos(
    start: chrono::NaiveDate,
    end: chrono::NaiveDate,
    sample_photos: &Vec<Bytes>,
) -> Vec<(String, Vec<Bytes>)> {
    let photo_count_choices = [1, 2, 3, 4, 5, 6];
    let photo_count_weights = [35, 20, 15, 15, 10, 5];
    let photo_count_dist = WeightedIndex::new(&photo_count_weights).unwrap();
    let mut rng = rand::rng();
    let mut days = Vec::new();
    for date in start.iter_days().take_while(|d| *d <= end) {
        let photo_count =
            photo_count_choices[photo_count_dist.sample(&mut rng)];
        let photos: Vec<Bytes> = (0..photo_count)
            .map(|_| {
                let rand_idx = rng.random_range(0..sample_photos.len());
                sample_photos[rand_idx].clone()
            })
            .collect();
        let date_iso8601 =
            date.and_hms_opt(0, 0, 0).unwrap().and_utc().to_rfc3339();
        days.push((date_iso8601, photos));
    }
    days
}

async fn generate_user() {
    let res = create_test_user(CreateTestUser {
        email: TEST_USER_EMAIL.to_string(),
        photon_url: PHOTON_URL.to_string(),
        photon_internal_url: PHOTON_INTERNAL_URL.to_string(),
    })
    .await;
    println!("User \"{TEST_USER_EMAIL}\" created");

    let sample_photos = read_dir_files("./sample_photos")
        .await
        .expect("Couldn't read sample photos");

    let client = SinkronClient::new(
        SINKRON_API_URL.to_string(),
        SINKRON_API_TOKEN.to_string(),
    );
    let col = "users/".to_string() + &res.user_id;

    let start = NaiveDate::from_ymd_opt(2026, 8, 10).unwrap();
    let end = NaiveDate::from_ymd_opt(2026, 12, 24).unwrap();
    let days = generate_user_photos(start, end, &sample_photos);

    for (day, photos) in days {
        let count = photos.len();
        for photo in photos {
            let file_id = client
                .upload_file(col.clone(), photo)
                .await
                .expect("Couldn't upload photo");
            let id = uuid::Uuid::new_v4();

            let doc = LoroDoc::new();
            doc.try_get_map("root")
                .unwrap()
                .insert("created_at", LoroValue::String(day.clone().into()))
                .unwrap();
            let snapshot = doc.export(loro::ExportMode::Snapshot).unwrap();
            let content = BASE64_STANDARD.encode(snapshot);
            client
                .create_document(CreateDocument {
                    col: col.clone(),
                    id,
                    content,
                    files: vec![file_id],
                    permissions: None,
                })
                .await
                .expect("Couldn't create document");
        }
        println!("{}: Created {} photos", day, count);
    }
}

#[tokio::main(flavor = "multi_thread", worker_threads = 4)]
pub async fn main() {
    generate_user().await;
}
