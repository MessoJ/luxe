import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const take = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100)
  const skip = Math.max(Number(req.query.offset) || 0, 0)
  const service = req.scope.resolve("luxeAdminAccess")
  const [events, count] = await service.listAndCountAdminAuditEvents(
    {},
    { order: { created_at: "DESC" }, take, skip },
  )
  res.json({ audit_events: events, count, limit: take, offset: skip })
}
