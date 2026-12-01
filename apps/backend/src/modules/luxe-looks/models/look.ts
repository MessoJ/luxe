import { model } from "@medusajs/framework/utils"

const Look = model.define("luxe_look", {
  id: model.id().primaryKey(),
  look_number: model.text().unique(),
  title: model.text(),
  handle: model.text().unique(),
  description: model.text().nullable(),
  hero_image_url: model.text().nullable(),
  bundle_price_kes: model.number(),
  compare_at_price_kes: model.number().nullable(),
  status: model.text().default("draft"),
})

export default Look
