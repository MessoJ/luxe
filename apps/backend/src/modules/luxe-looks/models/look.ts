import { model } from "@medusajs/framework/utils"

const Look = model.define("luxe_look", {
  id: model.id().primaryKey(),
  look_number: model.text().unique(),
  title: model.text(),
  handle: model.text().unique(),
  subtitle: model.text().nullable(),
  sort_order: model.number().default(0),
  description: model.text().nullable(),
  hero_image_url: model.text().nullable(),
  cutout_image_url: model.text().nullable(),
  hotspots: model.json().default({ points: [] }),
  metadata: model.json().nullable(),
  bundle_price_kes: model.number(),
  compare_at_price_kes: model.number().nullable(),
  status: model.text().default("draft"),
})

export default Look
