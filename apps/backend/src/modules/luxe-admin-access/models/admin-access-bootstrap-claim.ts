import { model } from "@medusajs/framework/utils"

const AdminAccessBootstrapClaim = model.define("luxe_admin_access_bootstrap", {
  id: model.text().primaryKey(),
  user_id: model.text(),
})

export default AdminAccessBootstrapClaim
