diesel::table! {
    auth_tokens (token) {
        token -> Uuid,
        created_at -> Timestamptz,
        expires_at -> Nullable<Timestamptz>,
        last_access -> Timestamptz,
        client_string -> Text,
        user_id -> Uuid,
    }
}

diesel::table! {
    otps (id) {
        id -> Uuid,
        created_at -> Timestamptz,
        email -> Text,
        code -> Text,
        attempts -> Int2,
    }
}


