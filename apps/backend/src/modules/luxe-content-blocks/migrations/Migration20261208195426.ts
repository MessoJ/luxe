import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261208195426 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "luxe_content_block" ("id" text not null, "slot" text check ("slot" in ('announcement_bar', 'homepage_hero', 'promo_banner')) not null default 'promo_banner', "title" text not null, "body" text not null, "cta_label" text null, "link_target" text null, "position" integer not null default 0, "status" text check ("status" in ('draft', 'published')) not null default 'draft', "starts_at" timestamptz null, "ends_at" timestamptz null, "image_url" text null, "metadata" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "luxe_content_block_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_content_block_deleted_at" ON "luxe_content_block" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_content_block_slot_status_position" ON "luxe_content_block" ("slot", "status", "position") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_content_block_starts_at_ends_at" ON "luxe_content_block" ("starts_at", "ends_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "luxe_sale_schedule" ("id" text not null, "name" text not null, "target_type" text check ("target_type" in ('product', 'collection', 'promo_code')) not null, "target_id" text not null, "discount_percent" integer null, "compare_at_active" boolean not null default true, "status" text check ("status" in ('draft', 'active', 'paused', 'ended')) not null default 'draft', "starts_at" timestamptz null, "ends_at" timestamptz null, "metadata" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "luxe_sale_schedule_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_sale_schedule_deleted_at" ON "luxe_sale_schedule" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_sale_schedule_status_target_type" ON "luxe_sale_schedule" ("status", "target_type") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "luxe_content_block" cascade;`);

    this.addSql(`drop table if exists "luxe_sale_schedule" cascade;`);
  }

}
