import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261127204829 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "luxe_wishlist_item" ("id" text not null, "customer_id" text not null, "product_id" text not null, "variant_id" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "luxe_wishlist_item_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_wishlist_item_deleted_at" ON "luxe_wishlist_item" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "luxe_wishlist_item" cascade;`);
  }

}
