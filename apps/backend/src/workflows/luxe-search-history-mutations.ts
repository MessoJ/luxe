import type { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"
import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { LUXE_SEARCH_HISTORY_MODULE } from "../modules/luxe-search-history/constants"
import type LuxeSearchHistoryModuleService from "../modules/luxe-search-history/service"
import {
  partitionSearchHistory,
  type SearchHistoryRecord,
} from "../modules/luxe-search-history/policy"

export type SearchHistoryIdentity = {
  customer_id: string
}

type SearchEntry = SearchHistoryRecord & {
  customer_id: string
}

type HistoryWorkflowInput =
  | { action: "prune"; identity: SearchHistoryIdentity; now: number }
  | {
      action: "record"
      identity: SearchHistoryIdentity
      query: string
      normalizedQuery: string
      now: number
    }
  | { action: "delete-all"; identity: SearchHistoryIdentity }
  | {
      action: "delete-owned"
      identity: SearchHistoryIdentity
      id: string
    }

type HistoryCompensation = {
  createdId?: string
  deleted: SearchEntry[]
}

type HistoryWorkflowResult =
  | { entries: SearchHistoryRecord[] }
  | { entry: SearchEntry }
  | { deleted: number }

function getService(container: MedusaContainer): LuxeSearchHistoryModuleService {
  return container.resolve<LuxeSearchHistoryModuleService>(
    LUXE_SEARCH_HISTORY_MODULE,
  )
}

function toEntry(entry: SearchEntry): SearchEntry {
  return {
    ...entry,
    created_at: new Date(entry.created_at),
  }
}

async function restoreEntry(
  service: LuxeSearchHistoryModuleService,
  entry: SearchEntry,
): Promise<void> {
  const data = {
    id: entry.id,
    customer_id: entry.customer_id,
    query: entry.query,
    normalized_query: entry.normalized_query,
    created_at: entry.created_at,
  }
  try {
    await service.retrieveSearchHistoryEntry(entry.id)
    await service.updateSearchHistoryEntries(data)
  } catch (error) {
    if (
      !(error instanceof MedusaError) ||
      error.type !== MedusaError.Types.NOT_FOUND
    ) {
      throw error
    }
    await service.createSearchHistoryEntries(data)
  }
}

const mutateSearchHistoryStep = createStep<
  HistoryWorkflowInput,
  HistoryWorkflowResult,
  HistoryCompensation
>(
  "mutate-search-history",
  async (
    input: HistoryWorkflowInput,
    { container }: { container: MedusaContainer },
  ) => {
    const service = getService(container)
    const compensation: HistoryCompensation = { deleted: [] }

    const deleteEntry = async (entry: SearchEntry) => {
      compensation.deleted.push(toEntry(entry))
      await service.deleteSearchHistoryEntries(entry.id)
    }

    if (input.action === "delete-owned") {
      const entry = await service.retrieveSearchHistoryEntry(input.id)
      if (entry.customer_id !== input.identity.customer_id) {
        throw new MedusaError(
          MedusaError.Types.NOT_FOUND,
          `Search history entry "${input.id}" was not found.`,
        )
      }
      try {
        await deleteEntry(entry as SearchEntry)
      } catch (error) {
        return StepResponse.permanentFailure(
          `Could not delete search history entry: ${String(error)}`,
          compensation,
        )
      }
      return new StepResponse({ entry }, compensation)
    }

    const entries = await service.listSearchHistoryEntries(input.identity)
    if (input.action === "delete-all") {
      try {
        for (const entry of entries) {
          await deleteEntry(entry as SearchEntry)
        }
      } catch (error) {
        return StepResponse.permanentFailure(
          `Could not delete search history: ${String(error)}`,
          compensation,
        )
      }
      return new StepResponse({ deleted: entries.length }, compensation)
    }

    const partitioned = partitionSearchHistory(
      entries.map((entry) =>
        toEntry(entry as SearchEntry),
      ) as SearchHistoryRecord[],
      input.now,
    )
    if (input.action === "prune") {
      try {
        for (const entry of partitioned.expired) {
          await deleteEntry(entry as SearchEntry)
        }
      } catch (error) {
        return StepResponse.permanentFailure(
          `Could not remove expired search history: ${String(error)}`,
          compensation,
        )
      }
      return new StepResponse({ entries: partitioned.active }, compensation)
    }

    let createdId: string | undefined
    try {
      for (const entry of partitioned.expired) {
        await deleteEntry(entry as SearchEntry)
      }

      const duplicate = partitioned.active.find(
        (entry) => entry.normalized_query === input.normalizedQuery,
      )
      if (duplicate) {
        await deleteEntry(duplicate as SearchEntry)
      }

      const entry = await service.createSearchHistoryEntries({
        ...input.identity,
        query: input.query,
        normalized_query: input.normalizedQuery,
      })
      createdId = entry.id
      compensation.createdId = entry.id

      const refreshed = [
        toEntry(entry as SearchEntry),
        ...partitioned.active.filter((candidate) => candidate.id !== duplicate?.id),
      ]
      const overflow = partitionSearchHistory(
        refreshed as SearchHistoryRecord[],
        input.now,
      ).overflow
      for (const candidate of overflow) {
        await deleteEntry(candidate as SearchEntry)
      }

      return new StepResponse({ entry }, compensation)
    } catch (error) {
      if (!compensation.createdId && createdId) {
        compensation.createdId = createdId
      }
      return StepResponse.permanentFailure(
        `Could not record search history: ${String(error)}`,
        compensation,
      )
    }
  },
  async (
    compensation: HistoryCompensation | undefined,
    { container }: { container: MedusaContainer },
  ) => {
    if (!compensation) {
      return
    }
    const service = getService(container)
    if (compensation.createdId) {
      await service.deleteSearchHistoryEntries(compensation.createdId)
    }
    for (const entry of compensation.deleted) {
      await restoreEntry(service, entry)
    }
  },
)

export const luxeSearchHistoryMutationWorkflow = createWorkflow(
  "luxe-search-history-mutation",
  (input: HistoryWorkflowInput) =>
    new WorkflowResponse(mutateSearchHistoryStep(input)),
)

