import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261208195500 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "luxe_marketing_setting" drop constraint if exists "luxe_marketing_setting_key_unique";`);
    this.addSql(`alter table if exists "luxe_conversion_dispatch_log" drop constraint if exists "luxe_conversion_dispatch_log_event_id_platform_unique";`);
    this.addSql(`create table if not exists "luxe_ad_spend_entry" ("id" text not null, "campaign_date" text not null, "source" text not null, "campaign" text not null, "spend_kes" integer not null, "notes" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "luxe_ad_spend_entry_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_ad_spend_entry_deleted_at" ON "luxe_ad_spend_entry" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_ad_spend_entry_source_campaign" ON "luxe_ad_spend_entry" ("source", "campaign") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_ad_spend_entry_campaign_date" ON "luxe_ad_spend_entry" ("campaign_date") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "luxe_conversion_dispatch_log" ("id" text not null, "event_id" text not null, "platform" text check ("platform" in ('meta', 'tiktok')) not null, "event_name" text not null, "order_id" text not null, "status" text check ("status" in ('sent', 'skipped_unconfigured', 'failed')) not null, "response_code" integer null, "payload_summary" jsonb not null, "dispatched_at" timestamptz not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "luxe_conversion_dispatch_log_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_conversion_dispatch_log_deleted_at" ON "luxe_conversion_dispatch_log" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_luxe_conversion_dispatch_log_event_id_platform_unique" ON "luxe_conversion_dispatch_log" ("event_id", "platform") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_conversion_dispatch_log_order_id" ON "luxe_conversion_dispatch_log" ("order_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "luxe_marketing_setting" ("id" text not null, "key" text not null, "meta_pixel_id" text null, "meta_capi_token" text null, "tiktok_pixel_id" text null, "tiktok_events_token" text null, "ga4_measurement_id" text null, "google_ads_conversion_id" text null, "google_ads_conversion_label" text null, "intimate_apparel_policy_confirmed" boolean not null default false, "updated_by" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "luxe_marketing_setting_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_luxe_marketing_setting_key_unique" ON "luxe_marketing_setting" ("key") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_marketing_setting_deleted_at" ON "luxe_marketing_setting" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "luxe_ad_spend_entry" cascade;`);

    this.addSql(`drop table if exists "luxe_conversion_dispatch_log" cascade;`);

    this.addSql(`drop table if exists "luxe_marketing_setting" cascade;`);
  }

}
