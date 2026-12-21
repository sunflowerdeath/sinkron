// @generated automatically by Diesel CLI.

diesel::table! {
    invites (id) {
        id -> Uuid,
        created_at -> Timestamptz,
        updated_at -> Timestamptz,
        space_id -> Uuid,
        from_user_id -> Uuid,
        to_user_id -> Uuid,
        role -> Text,
        status -> Text,
        is_hidden -> Bool,
    }
}

diesel::table! {
    space_members (id) {
        id -> Uuid,
        created_at -> Timestamptz,
        updated_at -> Timestamptz,
        user_id -> Uuid,
        space_id -> Uuid,
        role -> Text,
    }
}

diesel::table! {
    spaces (id) {
        id -> Uuid,
        created_at -> Timestamptz,
        owner_id -> Uuid,
        picture -> Text,
    }
}

diesel::table! {
    users (id) {
        id -> Uuid,
        created_at -> Timestamptz,
        updated_at -> Timestamptz,
        email -> Text,
        is_disabled -> Bool,
        picture -> Text,
    }
}

diesel::joinable!(invites -> spaces (space_id));
diesel::joinable!(space_members -> spaces (space_id));
diesel::joinable!(space_members -> users (user_id));
diesel::joinable!(spaces -> users (owner_id));

diesel::allow_tables_to_appear_in_same_query!(
    invites,
    space_members,
    spaces,
    users,
);
