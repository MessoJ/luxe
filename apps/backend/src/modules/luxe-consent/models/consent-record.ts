import { model } from "@medusajs/framework/utils"

const ConsentRecord = model
  .define("luxe_consent_record", {
    id: model.id().primaryKey(),
    consent_id: model.text(),
    customer_id: model.text().nullable(),
    essential: model.boolean().default(true),
    analytics: model.boolean().default(false),
    advertising: model.boolean().default(false),
    policy_version: model.text(),
    source: model.text().default("banner"),
    recorded_at: model.dateTime(),
  })
  .indexes([
    { on: ["consent_id"] },
    { on: ["recorded_at"] },
  ])

export default ConsentRecord
