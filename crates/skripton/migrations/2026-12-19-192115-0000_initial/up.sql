CREATE TABLE "users" (
    "id" uuid NOT NULL PRIMARY KEY,
    "created_at" timestamp with time zone NOT NULL DEFAULT now(),
    "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
    "email" text NOT NULL UNIQUE,
    "is_disabled" boolean NOT NULL DEFAULT false,
    "picture" text NOT NULL
);

CREATE TABLE "spaces" (
    "id" uuid NOT NULL PRIMARY KEY,
    "created_at" timestamp with time zone NOT NULL DEFAULT now(),
    "owner_id" uuid NOT NULL,
    "picture" text NOT NULL,
    CONSTRAINT spaces_fk_owner
        FOREIGN KEY ("owner_id") REFERENCES "users"("id") 
            ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE "space_members" (
    "id" uuid NOT NULL PRIMARY KEY,
    "created_at" timestamp with time zone NOT NULL DEFAULT now(),
    "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
    "user_id" uuid NOT NULL,
    "space_id" uuid NOT NULL,
    "role" text NOT NULL,
    CONSTRAINT space_members_fk_user
        FOREIGN KEY ("user_id") REFERENCES "users"("id") 
            ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT space_members_fk_space
        FOREIGN KEY ("space_id") REFERENCES "spaces"("id") 
            ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE "invites" (
    "id" uuid NOT NULL PRIMARY KEY,
    "created_at" timestamp with time zone NOT NULL DEFAULT now(),
    "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
    "space_id" uuid NOT NULL,
    "from_user_id" uuid NOT NULL,
    "to_user_id" uuid NOT NULL,
    "role" text NOT NULL,
    "status" text NOT NULL,
    "is_hidden" boolean NOT NULL DEFAULT false,
    CONSTRAINT invites_fk_from_user
        FOREIGN KEY ("from_user_id") REFERENCES "users"("id") 
            ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT invites_fk_to_user
        FOREIGN KEY ("from_user_id") REFERENCES "users"("id") 
            ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT invites_fk_space
        FOREIGN KEY ("space_id") REFERENCES "spaces"("id") 
            ON DELETE NO ACTION ON UPDATE NO ACTION
);
