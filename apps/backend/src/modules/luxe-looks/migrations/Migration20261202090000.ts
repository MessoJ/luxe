import { Migration } from "@medusajs/framework/mikro-orm/migrations"

export class Migration20261202090000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `update "luxe_look" set "sort_order" = case "look_number" when 'Look 01' then 1 when 'Look 02' then 2 when 'Look 03' then 3 end, "metadata" = '{"is_placeholder": true}'::jsonb where ("look_number" = 'Look 01' and "title" = 'Everyday Seamless Set' and "handle" = 'look-01' and "sort_order" = 0 and "metadata" is null) or ("look_number" = 'Look 02' and "title" = 'Midnight Lace Duo' and "handle" = 'look-02' and "sort_order" = 0 and "metadata" is null) or ("look_number" = 'Look 03' and "title" = 'Cozy Holiday Night-In' and "handle" = 'look-03' and "sort_order" = 0 and "metadata" is null);`,
    )
  }

  override async down(): Promise<void> {}
}
