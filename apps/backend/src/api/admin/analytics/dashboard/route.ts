import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { queryDashboardMetrics } from "../../../../lib/luxe-analytics"

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const days =
    typeof req.query.days === "string" ? Number(req.query.days) || 30 : 30
  const lowStockThreshold =
    typeof req.query.low_stock_threshold === "string"
      ? Number(req.query.low_stock_threshold) || 5
      : 5

  const metrics = await queryDashboardMetrics(req.scope, {
    days,
    lowStockThreshold,
  })
  res.json({ dashboard: metrics })
}
