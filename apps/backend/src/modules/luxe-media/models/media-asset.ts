import { model } from "@medusajs/framework/utils"

const MediaAsset = model
  .define("luxe_media_asset", {
    id: model.id().primaryKey(),
    original_url: model.text(),
    filename: model.text(),
    mime_type: model.text(),
    status: model.text().default("queued"),
    original_width: model.number().nullable(),
    original_height: model.number().nullable(),
    sha256: model.text().nullable(),
    variants_json: model.text().default("{}"),
    blur_data_url: model.text().nullable(),
    error: model.text().nullable(),
    attempts: model.number().default(0),
  })
  .indexes([
    {
      on: ["original_url"],
      unique: true,
    },
    {
      on: ["status", "created_at"],
    },
  ])

export default MediaAsset
