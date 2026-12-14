import { model } from "@medusajs/framework/utils"

const MarketingSetting = model.define("luxe_marketing_setting", {
  id: model.id().primaryKey(),
  key: model.text().unique(),
  meta_pixel_id: model.text().nullable(),
  meta_capi_token: model.text().nullable(),
  tiktok_pixel_id: model.text().nullable(),
  tiktok_events_token: model.text().nullable(),
  ga4_measurement_id: model.text().nullable(),
  google_ads_conversion_id: model.text().nullable(),
  google_ads_conversion_label: model.text().nullable(),
  intimate_apparel_policy_confirmed: model.boolean().default(false),
  updated_by: model.text().nullable(),
})

export default MarketingSetting
