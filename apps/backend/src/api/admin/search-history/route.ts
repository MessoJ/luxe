import { MedusaError } from "@medusajs/framework/utils"
import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { LUXE_SEARCH_HISTORY_MODULE } from "../../../modules/luxe-search-history/constants"
import type LuxeSearchHistoryModuleService from "../../../modules/luxe-search-history/service"
import { adminSearchHistoryCreateSchema } from "../../../modules/luxe-search-history/validation"
import { normalizeSearchQuery } from "../../../modules/luxe-search-history/policy"
import { luxeEntityMutationWorkflow } from "../../../workflows/luxe-entity-mutations"

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const service = req.scope.resolve<LuxeSearchHistoryModuleService>(
    LUXE_SEARCH_HISTORY_MODULE,
  )
  res.json({ entries: await service.listSearchHistoryEntries() })
}

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const parsed = adminSearchHistoryCreateSchema.safeParse(req.body)
  if (!parsed.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, parsed.error.message)
  }
  const normalizedQuery = normalizeSearchQuery(parsed.data.query)
  const { result: entry } = await luxeEntityMutationWorkflow(req.scope).run({
    input: {
      entity: "search-history",
      action: "create",
      data: {
        query: parsed.data.query,
        normalized_query: normalizedQuery,
        customer_id: parsed.data.customer_id,
      },
    },
  })

  res.status(201).json({ entry })
}
