import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { LUXE_SEARCH_HISTORY_MODULE } from "../../../modules/luxe-search-history/constants"
import type LuxeSearchHistoryModuleService from "../../../modules/luxe-search-history/service"
import { getSearchAnalyticsCutoff } from "../../../modules/luxe-search-history/policy"

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const service = req.scope.resolve<LuxeSearchHistoryModuleService>(
    LUXE_SEARCH_HISTORY_MODULE,
  )
  const cutoff = getSearchAnalyticsCutoff(Date.now())
  const queries = new Map<string, { search_count: number; zero_result_count: number }>()
  const take = 500
  let offset = 0

  while (true) {
    const events = await service.listSearchQueryAnalytics(
      { created_at: { $gte: cutoff } },
      { take, skip: offset, order: { created_at: "DESC" } },
    )
    for (const event of events) {
      const counts = queries.get(event.query) ?? {
        search_count: 0,
        zero_result_count: 0,
      }
      counts.search_count += 1
      if (event.result_count === 0) {
        counts.zero_result_count += 1
      }
      queries.set(event.query, counts)
    }
    if (events.length < take) {
      break
    }
    offset += events.length
  }

  const report = Array.from(queries, ([query, counts]) => ({
    query,
    ...counts,
  })).sort(
    (left, right) =>
      right.search_count - left.search_count || left.query.localeCompare(right.query),
  )

  res.json({
    window_start: cutoff.toISOString(),
    queries: report,
  })
}
