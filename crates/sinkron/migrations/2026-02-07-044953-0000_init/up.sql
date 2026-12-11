CREATE TABLE "collections" (
    "id" text NOT NULL,
    "is_ref" boolean NOT NULL DEFAULT false,
    "colrev" bigint NOT NULL DEFAULT 0,
    "permissions" text NOT NULL,
    "storage_limit" bigint NOT NULL,
    "used_storage" bigint NOT NULL DEFAULT 0,
    CONSTRAINT collections_pk PRIMARY KEY ("id")
);

CREATE TABLE "triggers" (
    "id" uuid NOT NULL,
    "col_id" text NOT NULL,
    "event" int NOT NULL,
    "url" text NOT NULL,
    CONSTRAINT triggers_pk PRIMARY KEY ("id"),
    CONSTRAINT triggers_fk_col
        FOREIGN KEY ("col_id") REFERENCES "collections"("id") 
            ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE "documents" (
    "id" uuid NOT NULL,
    "created_at" timestamp with time zone NOT NULL DEFAULT now(),
    "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
    "col_id" text NOT NULL,
    "colrev" bigint NOT NULL,
    "content" bytea,
    "is_deleted" boolean NOT NULL DEFAULT false,
    "permissions" text NOT NULL,
    CONSTRAINT documents_pk PRIMARY KEY ("id"),
    CONSTRAINT documents_fk_col
        FOREIGN KEY ("col_id") REFERENCES "collections"("id") 
            ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE INDEX ON "documents" ("col_id", "colrev");
SELECT diesel_manage_updated_at('documents');

CREATE TABLE "file_uploads" (
    "id" uuid NOT NULL,
    "file_id" uuid UNIQUE NOT NULL,
    "created_at" timestamp with time zone NOT NULL DEFAULT now(),
    "col_id" text NOT NULL,
    "size" bigint NOT NULL,
    "checksum" text NOT NULL,
    CONSTRAINT file_uploads_pk PRIMARY KEY ("id"),
    CONSTRAINT file_uploads_fk_col
        FOREIGN KEY ("col_id") REFERENCES "collections"("id") 
            ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE INDEX ON "file_uploads" ("file_id");
CREATE INDEX ON "file_uploads" ("col_id");

CREATE TABLE "files" (
    "id" uuid NOT NULL,
    "col_id" text NOT NULL,
    "doc_id" uuid NOT NULL,
    "size" bigint NOT NULL,
    "checksum" text NOT NULL,
    CONSTRAINT files_pk PRIMARY KEY ("id"),
    CONSTRAINT files_fk_col
        FOREIGN KEY ("col_id") REFERENCES "collections"("id") 
            ON DELETE NO ACTION ON UPDATE NO ACTION
    -- Disable contstraint as files must be created before document
    --  CONSTRAINT files_fk_doc
        --  FOREIGN KEY ("doc_id") REFERENCES "documents"("id") 
            --  ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE INDEX ON "files" ("col_id");
CREATE INDEX ON "files" ("doc_id");

CREATE TABLE "refs" (
    "id" uuid NOT NULL DEFAULT gen_random_uuid(),
    "is_deleted" boolean NOT NULL DEFAULT false,
    "colrev" bigint NOT NULL,
    "col_id" text NOT NULL,
    "doc_id" uuid NOT NULL,
    CONSTRAINT refs_pk PRIMARY KEY ("id"),
    CONSTRAINT refs_fk_col
        FOREIGN KEY ("col_id") REFERENCES "collections"("id") 
            ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT refs_fk_doc
        FOREIGN KEY ("doc_id") REFERENCES "documents"("id") 
            ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE INDEX ON "refs" ("doc_id");
CREATE INDEX ON "refs" ("col_id", "colrev");

CREATE TABLE "groups" (
    "id" text NOT NULL,
    CONSTRAINT groups_pk PRIMARY KEY ("id")
);

CREATE TABLE "members" (
    "id" uuid NOT NULL DEFAULT gen_random_uuid(),
    "group" text NOT NULL,
    "user" text NOT NULL,
    CONSTRAINT members_pk PRIMARY KEY ("id"),
    CONSTRAINT members_fk_group
        FOREIGN KEY ("group") REFERENCES "groups"("id") 
            ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE INDEX ON "members" ("user");

