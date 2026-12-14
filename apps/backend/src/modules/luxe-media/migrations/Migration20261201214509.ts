import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261201214509 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "luxe_media_asset_link" drop constraint if exists "luxe_media_asset_link_media_asset_id_product_id_unique";`);
    this.addSql(`alter table if exists "luxe_media_asset" drop constraint if exists "luxe_media_asset_original_url_unique";`);
    this.addSql(`create table if not exists "luxe_media_asset" ("id" text not null, "original_url" text not null, "filename" text not null, "mime_type" text not null, "status" text not null default 'queued', "original_width" integer null, "original_height" integer null, "sha256" text null, "variants_json" text not null default '{}', "blur_data_url" text null, "error" text null, "attempts" integer not null default 0, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "luxe_media_asset_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_media_asset_deleted_at" ON "luxe_media_asset" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_luxe_media_asset_original_url_unique" ON "luxe_media_asset" ("original_url") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_media_asset_status_created_at" ON "luxe_media_asset" ("status", "created_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "luxe_media_asset_link" ("id" text not null, "media_asset_id" text not null, "product_id" text not null, "original_url" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "luxe_media_asset_link_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_media_asset_link_deleted_at" ON "luxe_media_asset_link" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_luxe_media_asset_link_media_asset_id_product_id_unique" ON "luxe_media_asset_link" ("media_asset_id", "product_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_media_asset_link_product_id" ON "luxe_media_asset_link" ("product_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "luxe_media_asset" cascade;`);

    this.addSql(`drop table if exists "luxe_media_asset_link" cascade;`);
  }

}
