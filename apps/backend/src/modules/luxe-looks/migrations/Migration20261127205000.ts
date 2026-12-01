import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261127205000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "luxe_look_item" drop constraint if exists "luxe_look_item_look_id_position_unique";`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_luxe_look_item_look_id_position_unique" ON "luxe_look_item" ("look_id", "position") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop index if exists "IDX_luxe_look_item_look_id_position_unique";`);
  }

}
