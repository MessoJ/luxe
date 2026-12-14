import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261207090944 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "luxe_admin_user_role" drop constraint if exists "luxe_admin_user_role_user_id_role_id_unique";`);
    this.addSql(`alter table if exists "luxe_admin_role" drop constraint if exists "luxe_admin_role_slug_unique";`);
    this.addSql(`alter table if exists "luxe_admin_role" drop constraint if exists "luxe_admin_role_name_unique";`);
    this.addSql(`create table if not exists "luxe_admin_access_bootstrap" ("id" text not null, "user_id" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "luxe_admin_access_bootstrap_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_admin_access_bootstrap_deleted_at" ON "luxe_admin_access_bootstrap" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "luxe_admin_audit_event" ("id" text not null, "actor_id" text null, "action" text not null, "resource" text not null, "resource_id" text null, "outcome" text check ("outcome" in ('succeeded', 'denied', 'failed')) not null, "method" text not null, "request_id" text null, "status_code" integer not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "luxe_admin_audit_event_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_admin_audit_event_deleted_at" ON "luxe_admin_audit_event" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_admin_audit_event_created_at" ON "luxe_admin_audit_event" ("created_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_admin_audit_event_actor_id_created_at" ON "luxe_admin_audit_event" ("actor_id", "created_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_admin_audit_event_resource_created_at" ON "luxe_admin_audit_event" ("resource", "created_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_admin_audit_event_outcome_created_at" ON "luxe_admin_audit_event" ("outcome", "created_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "luxe_admin_role" ("id" text not null, "name" text not null, "slug" text not null, "description" text not null default '', "permission_keys" text not null default '[]', "is_system" boolean not null default false, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "luxe_admin_role_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_luxe_admin_role_name_unique" ON "luxe_admin_role" ("name") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_luxe_admin_role_slug_unique" ON "luxe_admin_role" ("slug") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_admin_role_deleted_at" ON "luxe_admin_role" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_admin_role_is_system_slug" ON "luxe_admin_role" ("is_system", "slug") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "luxe_admin_user_role" ("id" text not null, "user_id" text not null, "role_id" text not null, "assigned_by" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "luxe_admin_user_role_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_admin_user_role_deleted_at" ON "luxe_admin_user_role" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_luxe_admin_user_role_user_id_role_id_unique" ON "luxe_admin_user_role" ("user_id", "role_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_admin_user_role_role_id_user_id" ON "luxe_admin_user_role" ("role_id", "user_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "luxe_admin_access_bootstrap" cascade;`);

    this.addSql(`drop table if exists "luxe_admin_audit_event" cascade;`);

    this.addSql(`drop table if exists "luxe_admin_role" cascade;`);

    this.addSql(`drop table if exists "luxe_admin_user_role" cascade;`);
  }

}
