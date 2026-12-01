import { model } from "@medusajs/framework/utils"

const Review = model
  .define("luxe_review", {
    id: model.id().primaryKey(),
    customer_id: model.text(),
    product_id: model.text(),
    order_id: model.text(),
    rating: model.number(),
    fit_feedback: model.text().nullable(),
    review_text: model.text().nullable(),
    status: model.text().default("pending"),
    verified_purchase: model.boolean().default(false),
    moderator_id: model.text().nullable(),
    moderation_reason: model.text().nullable(),
  })
  .indexes([
    {
      on: ["customer_id", "order_id", "product_id"],
      unique: true,
    },
    {
      on: ["product_id", "status"],
    },
  ])

export default Review
