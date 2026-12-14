import { model } from "@medusajs/framework/utils"

const AdminUserRole = model
  .define("luxe_admin_user_role", {
    id: model.id().primaryKey(),
    user_id: model.text(),
    role_id: model.text(),
    assigned_by: model.text().nullable(),
  })
  .indexes([
    { on: ["user_id", "role_id"], unique: true },
    { on: ["role_id", "user_id"] },
  ])

export default AdminUserRole
