import { model } from "@medusajs/framework/utils"

const WishlistItem = model
  .define("luxe_wishlist_item", {
    id: model.id().primaryKey(),
    customer_id: model.text(),
    product_id: model.text(),
    variant_id: model.text().nullable(),
  })
  .indexes([
    {
      on: ["customer_id", "product_id"],
      unique: true,
    },
  ])

export default WishlistItem
