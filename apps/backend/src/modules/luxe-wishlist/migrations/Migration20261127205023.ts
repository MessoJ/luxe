import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261127205023 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "luxe_wishlist_item" drop constraint if exists "luxe_wishlist_item_customer_id_product_id_unique";`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_luxe_wishlist_item_customer_id_product_id_unique" ON "luxe_wishlist_item" ("customer_id", "product_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop index if exists "IDX_luxe_wishlist_item_customer_id_product_id_unique";`);
  }

}
