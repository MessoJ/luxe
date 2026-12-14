import { model } from "@medusajs/framework/utils"

const SaleSchedule = model
  .define("luxe_sale_schedule", {
    id: model.id().primaryKey(),
    name: model.text(),
    target_type: model.enum(["product", "collection", "promo_code"]),
    target_id: model.text(),
    discount_percent: model.number().nullable(),
    compare_at_active: model.boolean().default(true),
    status: model.enum(["draft", "active", "paused", "ended"]).default("draft"),
    starts_at: model.dateTime().nullable(),
    ends_at: model.dateTime().nullable(),
    metadata: model.json().nullable(),
  })
  .indexes([{ on: ["status", "target_type"] }])

export default SaleSchedule
