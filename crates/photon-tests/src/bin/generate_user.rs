use photon_tests::helpers::{CreateTestUser, create_test_user};

const PHOTON_URL: &'static str = "http://localhost:80";
const PHOTON_INTERNAL_URL: &'static str = "http://localhost:8080";

const TEST_USER_EMAIL: &'static str = "test@test.com";

async fn generate_random_user() {
    let res = create_test_user(CreateTestUser {
        email: TEST_USER_EMAIL.to_string(),
        photon_url: PHOTON_URL.to_string(),
        photon_internal_url: PHOTON_INTERNAL_URL.to_string(),
    })
    .await;
    println!("User \"{TEST_USER_EMAIL}\" created");

    // TODO generate photos
    // for every day in range (today - N years) ... (today):
        // select if it has photo (30%)?
        // select number of photos
            // 1 - 35%
            // 2 - 20%
            // 3 - 15%
            // 4 - 15%
            // 5 - 10%
            // 6 - 5%
        // using sinkron client:
            // 1. upload photos
            // 2. create document with this day "created-at"
}

#[tokio::main(flavor = "multi_thread", worker_threads = 4)]
pub async fn main() {
    generate_random_user().await;
}
