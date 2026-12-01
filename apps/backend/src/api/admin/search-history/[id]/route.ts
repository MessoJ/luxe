import { MedusaError } from "@medusajs/framework/utils"
import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { LUXE_SEARCH_HISTORY_MODULE } from "../../../../modules/luxe-search-history/constants"
import type LuxeSearchHistoryModuleService from "../../../../modules/luxe-search-history/service"
import { adminSearchHistoryUpdateSchema } from "../../../../modules/luxe-search-history/validation"
import { normalizeSearchQuery } from "../../../../modules/luxe-search-history/policy"
import { luxeEntityMutationWorkflow } from "../../../../workflows/luxe-entity-mutations"

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const service = req.scope.resolve<LuxeSearchHistoryModuleService>(
    LUXE_SEARCH_HISTORY_MODULE,
  )
  res.json({ entry: await service.retrieveSearchHistoryEntry(req.params.id) })
}

export async function PATCH(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const parsed = adminSearchHistoryUpdateSchema.safeParse(req.body)
  if (!parsed.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, parsed.error.message)
  }
  const { result: entry } = await luxeEntityMutationWorkflow(req.scope).run({
    input: {
      entity: "search-history",
      action: "update",
      id: req.params.id,
      data: {
        ...parsed.data,
        normalized_query: parsed.data.query
          ? normalizeSearchQuery(parsed.data.query)
          : undefined,
      },
    },
  })
  res.json({ entry })
}

export const POST = PATCH

export async function DELETE(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const { result: entry } = await luxeEntityMutationWorkflow(req.scope).run({
    input: { entity: "search-history", action: "delete", id: req.params.id },
  })
  res.status(200).json({ id: entry.id, deleted: true })
}
