import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261127204817 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "luxe_review" ("id" text not null, "customer_id" text not null, "product_id" text not null, "order_id" text not null, "rating" integer not null, "fit_feedback" text null, "review_text" text null, "status" text not null default 'pending', "verified_purchase" boolean not null default true, "moderator_id" text null, "moderation_reason" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "luxe_review_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_review_deleted_at" ON "luxe_review" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "luxe_review" cascade;`);
  }

}
