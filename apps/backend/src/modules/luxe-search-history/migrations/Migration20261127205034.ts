import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261127205034 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_search_history_entry_customer_id_created_at" ON "luxe_search_history_entry" ("customer_id", "created_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_luxe_search_history_entry_session_id_created_at" ON "luxe_search_history_entry" ("session_id", "created_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop index if exists "IDX_luxe_search_history_entry_customer_id_created_at";`);
    this.addSql(`drop index if exists "IDX_luxe_search_history_entry_session_id_created_at";`);
  }

}
