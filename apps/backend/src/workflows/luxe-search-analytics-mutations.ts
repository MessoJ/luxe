import type { MedusaContainer } from "@medusajs/framework/types"
import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { LUXE_SEARCH_HISTORY_MODULE } from "../modules/luxe-search-history/constants"
import type LuxeSearchHistoryModuleService from "../modules/luxe-search-history/service"
import { getSearchAnalyticsCutoff } from "../modules/luxe-search-history/policy"

type SearchQueryAnalytics = Awaited<
  ReturnType<LuxeSearchHistoryModuleService["retrieveSearchQueryAnalytics"]>
>

type AnalyticsMutationInput = {
  query: string
  result_count: number
  now: number
}

type AnalyticsCompensation = {
  createdId?: string
  deleted: SearchQueryAnalytics[]
}

function getService(container: MedusaContainer): LuxeSearchHistoryModuleService {
  return container.resolve<LuxeSearchHistoryModuleService>(
    LUXE_SEARCH_HISTORY_MODULE,
  )
}

const mutateSearchAnalyticsStep = createStep<
  AnalyticsMutationInput,
  { id: string; query: string; result_count: number; created_at: Date },
  AnalyticsCompensation
>(
  "mutate-search-query-analytics",
  async (
    input: AnalyticsMutationInput,
    { container }: { container: MedusaContainer },
  ) => {
    const service = getService(container)
    const compensation: AnalyticsCompensation = { deleted: [] }
    const cutoff = getSearchAnalyticsCutoff(input.now)
    const expired = await service.listSearchQueryAnalytics({
      created_at: { $lt: cutoff },
    })

    try {
      for (const event of expired) {
        compensation.deleted.push(event)
        await service.deleteSearchQueryAnalytics(event.id)
      }

      const [created] = await service.createSearchQueryAnalytics([
        { query: input.query, result_count: input.result_count },
      ])
      compensation.createdId = created.id
      return new StepResponse(created, compensation)
    } catch (error) {
      return StepResponse.permanentFailure(
        `Could not record anonymous search analytics: ${String(error)}`,
        compensation,
      )
    }
  },
  async (
    compensation: AnalyticsCompensation | undefined,
    { container }: { container: MedusaContainer },
  ) => {
    if (!compensation) {
      return
    }
    const service = getService(container)
    if (compensation.createdId) {
      await service.deleteSearchQueryAnalytics(compensation.createdId)
    }
    for (const event of compensation.deleted) {
      await service.restoreSearchQueryAnalytics(event.id)
    }
  },
)

export const luxeSearchAnalyticsMutationWorkflow = createWorkflow(
  "luxe-search-analytics-mutation",
  (input: AnalyticsMutationInput) =>
    new WorkflowResponse(mutateSearchAnalyticsStep(input)),
)
