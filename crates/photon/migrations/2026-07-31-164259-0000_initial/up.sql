CREATE TABLE "users" (
    "id" uuid NOT NULL PRIMARY KEY,
    "created_at" timestamp with time zone NOT NULL DEFAULT now(),
    "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
    "email" text NOT NULL UNIQUE,
    "is_disabled" boolean NOT NULL DEFAULT false,
    "picture" text NOT NULL
);

