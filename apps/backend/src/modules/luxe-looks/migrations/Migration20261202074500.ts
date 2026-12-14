import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261202074500 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "luxe_look" add column if not exists "subtitle" text null, add column if not exists "sort_order" integer not null default 0, add column if not exists "cutout_image_url" text null, add column if not exists "hotspots" jsonb not null default '{"points":[]}', add column if not exists "metadata" jsonb null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "luxe_look" drop column if exists "subtitle", drop column if exists "sort_order", drop column if exists "cutout_image_url", drop column if exists "hotspots", drop column if exists "metadata";`);
  }

}
