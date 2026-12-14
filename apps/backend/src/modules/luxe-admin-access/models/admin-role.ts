import { model } from "@medusajs/framework/utils"

const AdminRole = model
  .define("luxe_admin_role", {
    id: model.id().primaryKey(),
    name: model.text().unique(),
    slug: model.text().unique(),
    description: model.text().default(""),
    permission_keys: model.text().default("[]"),
    is_system: model.boolean().default(false),
  })
  .indexes([{ on: ["is_system", "slug"] }])

export default AdminRole
