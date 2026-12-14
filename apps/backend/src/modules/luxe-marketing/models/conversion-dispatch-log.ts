import { model } from "@medusajs/framework/utils"

const ConversionDispatchLog = model
  .define("luxe_conversion_dispatch_log", {
    id: model.id().primaryKey(),
    event_id: model.text(),
    platform: model.enum(["meta", "tiktok"]),
    event_name: model.text(),
    order_id: model.text(),
    status: model.enum(["sent", "skipped_unconfigured", "failed"]),
    response_code: model.number().nullable(),
    payload_summary: model.json(),
    dispatched_at: model.dateTime(),
  })
  .indexes([
    { on: ["event_id", "platform"], unique: true },
    { on: ["order_id"] },
  ])

export default ConversionDispatchLog
