import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261208195440 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "luxe_consent_record" ("id" text not null, "consent_id" text not null, "customer_id" text null, "essential" boolean not null default true, "analytics" boolean not null default false, "advertising" boolean not null default false, "policy_version" text not null, "source" text not null default 'banner', "recorded_at" timestamptz not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "luxe_consent_record_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_consent_record_deleted_at" ON "luxe_consent_record" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_consent_record_consent_id" ON "luxe_consent_record" ("consent_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_consent_record_recorded_at" ON "luxe_consent_record" ("recorded_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "luxe_consent_record" cascade;`);
  }

}
