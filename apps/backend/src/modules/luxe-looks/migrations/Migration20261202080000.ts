import { Migration } from "@medusajs/framework/mikro-orm/migrations"

export class Migration20261202080000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `update "luxe_look" set "title" = case "look_number" when 'Look 01' then 'Everyday Seamless Set' when 'Look 02' then 'Midnight Lace Duo' when 'Look 03' then 'Cozy Holiday Night-In' end where ("look_number" = 'Look 01' and "title" = 'Look 01') or ("look_number" = 'Look 02' and "title" = 'Look 02') or ("look_number" = 'Look 03' and "title" = 'Look 03');`,
    )
  }

  override async down(): Promise<void> {}
}
