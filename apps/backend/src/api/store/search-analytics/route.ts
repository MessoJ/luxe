import { MedusaError } from "@medusajs/framework/utils"
import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { searchAnalyticsInputSchema } from "../../../modules/luxe-search-history/validation"
import { normalizeSearchQuery } from "../../../modules/luxe-search-history/policy"
import { luxeSearchAnalyticsMutationWorkflow } from "../../../workflows/luxe-search-analytics-mutations"

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const parsed = searchAnalyticsInputSchema.safeParse(req.body)
  if (!parsed.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, parsed.error.message)
  }

  const { result: event } = await luxeSearchAnalyticsMutationWorkflow(
    req.scope,
  ).run({
    input: {
      query: normalizeSearchQuery(parsed.data.query),
      result_count: parsed.data.result_count,
      now: Date.now(),
    },
  })

  res.status(201).json({
    recorded: true,
    created_at: event.created_at,
  })
}
