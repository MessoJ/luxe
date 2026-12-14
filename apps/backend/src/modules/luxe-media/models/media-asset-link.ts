import { model } from "@medusajs/framework/utils"

const MediaAssetLink = model
  .define("luxe_media_asset_link", {
    id: model.id().primaryKey(),
    media_asset_id: model.text(),
    product_id: model.text(),
    original_url: model.text(),
  })
  .indexes([
    {
      on: ["media_asset_id", "product_id"],
      unique: true,
    },
    {
      on: ["product_id"],
    },
  ])

export default MediaAssetLink
