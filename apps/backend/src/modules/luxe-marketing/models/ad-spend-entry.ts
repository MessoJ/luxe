import { model } from "@medusajs/framework/utils"

const AdSpendEntry = model
  .define("luxe_ad_spend_entry", {
    id: model.id().primaryKey(),
    campaign_date: model.text(),
    source: model.text(),
    campaign: model.text(),
    spend_kes: model.number(),
    notes: model.text().nullable(),
  })
  .indexes([
    { on: ["source", "campaign"] },
    { on: ["campaign_date"] },
  ])

export default AdSpendEntry
