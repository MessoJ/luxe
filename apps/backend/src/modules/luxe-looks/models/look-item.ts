import { model } from "@medusajs/framework/utils"

const LookItem = model
  .define("luxe_look_item", {
    id: model.id().primaryKey(),
    look_id: model.text(),
    product_id: model.text(),
    label: model.text(),
    position: model.number(),
    quantity: model.number().default(1),
  })
  .indexes([
    {
      on: ["look_id", "position"],
      unique: true,
    },
  ])

export default LookItem
