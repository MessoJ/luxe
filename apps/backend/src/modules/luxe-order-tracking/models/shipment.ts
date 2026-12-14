import { model } from "@medusajs/framework/utils"

const Shipment = model
  .define("luxe_shipment", {
    id: model.id().primaryKey(),
    order_id: model.text().unique(),
    status: model.text().default("accepted"),
    courier: model.text().nullable(),
    estimated_delivery_at: model.text().nullable(),
    events: model.json().default({ milestones: [] }),
  })
  .indexes([
    {
      on: ["status"],
    },
  ])

export default Shipment
