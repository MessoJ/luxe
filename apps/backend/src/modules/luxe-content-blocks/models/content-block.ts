import { model } from "@medusajs/framework/utils"

const ContentBlock = model
  .define("luxe_content_block", {
    id: model.id().primaryKey(),
    slot: model
      .enum(["announcement_bar", "homepage_hero", "promo_banner"])
      .default("promo_banner"),
    title: model.text(),
    body: model.text(),
    cta_label: model.text().nullable(),
    link_target: model.text().nullable(),
    position: model.number().default(0),
    status: model.enum(["draft", "published"]).default("draft"),
    starts_at: model.dateTime().nullable(),
    ends_at: model.dateTime().nullable(),
    image_url: model.text().nullable(),
    metadata: model.json().nullable(),
  })
  .indexes([
    { on: ["slot", "status", "position"] },
    { on: ["starts_at", "ends_at"] },
  ])

export default ContentBlock
