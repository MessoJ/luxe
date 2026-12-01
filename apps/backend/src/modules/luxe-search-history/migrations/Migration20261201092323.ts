import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261201092323 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "luxe_search_query_analytics" ("id" text not null, "query" text not null, "result_count" integer not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "luxe_search_query_analytics_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_search_query_analytics_deleted_at" ON "luxe_search_query_analytics" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_search_query_analytics_created_at" ON "luxe_search_query_analytics" ("created_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_search_query_analytics_query_created_at" ON "luxe_search_query_analytics" ("query", "created_at") WHERE deleted_at IS NULL;`);

    this.addSql(`delete from "luxe_search_history_entry" where "customer_id" is null or "session_id" is not null;`);
    this.addSql(`drop index if exists "IDX_luxe_search_history_entry_session_id_created_at";`);
    this.addSql(`alter table if exists "luxe_search_history_entry" drop column if exists "session_id";`);

    this.addSql(`alter table if exists "luxe_search_history_entry" alter column "customer_id" type text using ("customer_id"::text);`);
    this.addSql(`alter table if exists "luxe_search_history_entry" alter column "customer_id" set not null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "luxe_search_query_analytics" cascade;`);

    this.addSql(`alter table if exists "luxe_search_history_entry" add column if not exists "session_id" text null;`);
    this.addSql(`alter table if exists "luxe_search_history_entry" alter column "customer_id" type text using ("customer_id"::text);`);
    this.addSql(`alter table if exists "luxe_search_history_entry" alter column "customer_id" drop not null;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_search_history_entry_session_id_created_at" ON "luxe_search_history_entry" ("session_id", "created_at") WHERE deleted_at IS NULL;`);
  }

}
