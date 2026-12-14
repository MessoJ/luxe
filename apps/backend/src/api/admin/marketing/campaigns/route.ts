import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { queryDashboardMetrics } from "../../../../lib/luxe-analytics"
import { LUXE_MARKETING_MODULE } from "../../../../modules/luxe-marketing/constants"
import type LuxeMarketingService from "../../../../modules/luxe-marketing/service"

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const marketingService =
    req.scope.resolve<LuxeMarketingService>(LUXE_MARKETING_MODULE)
  const [metrics, spendEntries, dispatchLogs] = await Promise.all([
    queryDashboardMetrics(req.scope, { days: 90 }),
    marketingService.listAdSpendEntries({}),
    marketingService.listConversionDispatchLogs({}),
  ])

  const sortedSpend = [...spendEntries].sort((left, right) =>
    right.campaign_date.localeCompare(left.campaign_date),
  )
  const sortedLogs = [...dispatchLogs]
    .sort(
      (left, right) =>
        new Date(right.dispatched_at).getTime() -
        new Date(left.dispatched_at).getTime(),
    )
    .slice(0, 50)

  res.json({
    campaigns: metrics.orders_by_source,
    ad_spend_entries: sortedSpend,
    conversion_logs: sortedLogs,
  })
}
