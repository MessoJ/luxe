import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261127204801 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "luxe_look" drop constraint if exists "luxe_look_handle_unique";`);
    this.addSql(`alter table if exists "luxe_look" drop constraint if exists "luxe_look_look_number_unique";`);
    this.addSql(`create table if not exists "luxe_look" ("id" text not null, "look_number" text not null, "title" text not null, "handle" text not null, "description" text null, "hero_image_url" text null, "bundle_price_kes" integer not null, "compare_at_price_kes" integer null, "status" text not null default 'draft', "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "luxe_look_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_luxe_look_look_number_unique" ON "luxe_look" ("look_number") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_luxe_look_handle_unique" ON "luxe_look" ("handle") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_look_deleted_at" ON "luxe_look" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "luxe_look_item" ("id" text not null, "look_id" text not null, "product_id" text not null, "label" text not null, "position" integer not null, "quantity" integer not null default 1, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "luxe_look_item_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_look_item_deleted_at" ON "luxe_look_item" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "luxe_look" cascade;`);

    this.addSql(`drop table if exists "luxe_look_item" cascade;`);
  }

}
