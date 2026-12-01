import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261127205012 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "luxe_review" drop constraint if exists "luxe_review_customer_id_order_id_product_id_unique";`);
    this.addSql(`alter table if exists "luxe_review" alter column "verified_purchase" type boolean using ("verified_purchase"::boolean);`);
    this.addSql(`alter table if exists "luxe_review" alter column "verified_purchase" set default false;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_luxe_review_customer_id_order_id_product_id_unique" ON "luxe_review" ("customer_id", "order_id", "product_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_review_product_id_status" ON "luxe_review" ("product_id", "status") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop index if exists "IDX_luxe_review_customer_id_order_id_product_id_unique";`);
    this.addSql(`drop index if exists "IDX_luxe_review_product_id_status";`);

    this.addSql(`alter table if exists "luxe_review" alter column "verified_purchase" type boolean using ("verified_purchase"::boolean);`);
    this.addSql(`alter table if exists "luxe_review" alter column "verified_purchase" set default true;`);
  }

}
