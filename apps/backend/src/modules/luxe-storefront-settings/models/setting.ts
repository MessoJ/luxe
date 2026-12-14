import { model } from "@medusajs/framework/utils"

const Setting = model.define("luxe_storefront_setting", {
  id: model.id().primaryKey(),
  key: model.text().unique(),
  settings: model.json(),
})

export default Setting
