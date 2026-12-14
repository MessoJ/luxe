import { model } from "@medusajs/framework/utils"

const AdminAuditEvent = model
  .define("luxe_admin_audit_event", {
    id: model.id().primaryKey(),
    actor_id: model.text().nullable(),
    action: model.text(),
    resource: model.text(),
    resource_id: model.text().nullable(),
    outcome: model.enum(["succeeded", "denied", "failed"]),
    method: model.text(),
    request_id: model.text().nullable(),
    status_code: model.number(),
  })
  .indexes([
    { on: ["created_at"] },
    { on: ["actor_id", "created_at"] },
    { on: ["resource", "created_at"] },
    { on: ["outcome", "created_at"] },
  ])

export default AdminAuditEvent
