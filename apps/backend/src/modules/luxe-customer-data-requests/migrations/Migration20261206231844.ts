import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261206231844 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "luxe_customer_data_request" ("id" text not null, "customer_id" text not null, "status" text check ("status" in ('pending', 'in_review', 'completed', 'rejected')) not null default 'pending', "reviewed_by" text null, "resolution_note" text null, "resolved_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "luxe_customer_data_request_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_customer_data_request_customer" ON "luxe_customer_data_request" ("customer_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_customer_data_request_deleted_at" ON "luxe_customer_data_request" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "luxe_customer_data_request" cascade;`);
  }

}
