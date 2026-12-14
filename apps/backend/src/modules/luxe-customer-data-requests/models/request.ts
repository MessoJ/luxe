import { model } from "@medusajs/framework/utils"

const CustomerDataRequest = model.define("luxe_customer_data_request", {
  id: model.id().primaryKey(),
  customer_id: model.text().index("IDX_luxe_customer_data_request_customer"),
  status: model
    .enum(["pending", "in_review", "completed", "rejected"])
    .default("pending"),
  reviewed_by: model.text().nullable(),
  resolution_note: model.text().nullable(),
  resolved_at: model.dateTime().nullable(),
})

export default CustomerDataRequest
