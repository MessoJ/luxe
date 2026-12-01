import type { MedusaContainer } from "@medusajs/framework/types"
import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { LUXE_REVIEWS_MODULE } from "../modules/luxe-reviews/constants"
import type LuxeReviewsModuleService from "../modules/luxe-reviews/service"
import { LUXE_SEARCH_HISTORY_MODULE } from "../modules/luxe-search-history/constants"
import type LuxeSearchHistoryModuleService from "../modules/luxe-search-history/service"
import { LUXE_WISHLIST_MODULE } from "../modules/luxe-wishlist/constants"
import type LuxeWishlistModuleService from "../modules/luxe-wishlist/service"

type ReviewData =
  Parameters<LuxeReviewsModuleService["createReviews"]>[0][number]
type ReviewRecord = Awaited<
  ReturnType<LuxeReviewsModuleService["retrieveReview"]>
>
type SearchHistoryData =
  Parameters<LuxeSearchHistoryModuleService["createSearchHistoryEntries"]>[0][number]
type SearchHistoryRecord = Awaited<
  ReturnType<LuxeSearchHistoryModuleService["retrieveSearchHistoryEntry"]>
>
type WishlistData =
  Parameters<LuxeWishlistModuleService["createWishlistItems"]>[0][number]
type WishlistRecord = Awaited<
  ReturnType<LuxeWishlistModuleService["retrieveWishlistItem"]>
>

type EntityRecord = ReviewRecord | SearchHistoryRecord | WishlistRecord
export type LuxeEntityMutationInput =
  | { entity: "reviews"; action: "create"; data: ReviewData }
  | { entity: "reviews"; action: "update"; id: string; data: Partial<ReviewData> }
  | { entity: "reviews"; action: "delete"; id: string }
  | { entity: "search-history"; action: "create"; data: SearchHistoryData }
  | { entity: "search-history"; action: "update"; id: string; data: Partial<SearchHistoryData> }
  | { entity: "search-history"; action: "delete"; id: string }
  | { entity: "wishlist"; action: "create"; data: WishlistData }
  | { entity: "wishlist"; action: "update"; id: string; data: Partial<WishlistData> }
  | { entity: "wishlist"; action: "delete"; id: string }

type MutationCompensation =
  | { entity: "reviews"; action: "create"; id: string }
  | { entity: "reviews"; action: "update" | "delete"; id: string; snapshot: ReviewRecord }
  | { entity: "search-history"; action: "create"; id: string }
  | { entity: "search-history"; action: "update" | "delete"; id: string; snapshot: SearchHistoryRecord }
  | { entity: "wishlist"; action: "create"; id: string }
  | { entity: "wishlist"; action: "update" | "delete"; id: string; snapshot: WishlistRecord }

function recordData(record: EntityRecord): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(record).filter(
      ([key]) =>
        key !== "created_at" &&
        key !== "updated_at" &&
        key !== "deleted_at",
    ),
  )
}

const mutateEntityStep = createStep<
  LuxeEntityMutationInput,
  EntityRecord,
  MutationCompensation | undefined
>(
  "mutate-entity",
  async (
    input: LuxeEntityMutationInput,
    { container }: { container: MedusaContainer },
  ) => {
    if (input.entity === "reviews") {
      const service = container.resolve<LuxeReviewsModuleService>(
        LUXE_REVIEWS_MODULE,
      )
      if (input.action === "create") {
        const [record] = await service.createReviews([input.data])
        return new StepResponse(record, {
          entity: input.entity,
          action: input.action,
          id: record.id,
        })
      }
      const snapshot = await service.retrieveReview(input.id)
      if (input.action === "update") {
        const [record] = await service.updateReviews([
          { selector: { id: input.id }, data: input.data },
        ])
        return new StepResponse(record, {
          entity: input.entity,
          action: input.action,
          id: input.id,
          snapshot,
        })
      }
      await service.deleteReviews(input.id)
      return new StepResponse(snapshot, {
        entity: input.entity,
        action: input.action,
        id: input.id,
        snapshot,
      })
    }

    if (input.entity === "search-history") {
      const service = container.resolve<LuxeSearchHistoryModuleService>(
        LUXE_SEARCH_HISTORY_MODULE,
      )
      if (input.action === "create") {
        const [record] = await service.createSearchHistoryEntries([input.data])
        return new StepResponse(record, {
          entity: input.entity,
          action: input.action,
          id: record.id,
        })
      }
      const snapshot = await service.retrieveSearchHistoryEntry(input.id)
      if (input.action === "update") {
        const [record] = await service.updateSearchHistoryEntries([
          { selector: { id: input.id }, data: input.data },
        ])
        return new StepResponse(record, {
          entity: input.entity,
          action: input.action,
          id: input.id,
          snapshot,
        })
      }
      await service.deleteSearchHistoryEntries(input.id)
      return new StepResponse(snapshot, {
        entity: input.entity,
        action: input.action,
        id: input.id,
        snapshot,
      })
    }

    const service = container.resolve<LuxeWishlistModuleService>(
      LUXE_WISHLIST_MODULE,
    )
    if (input.action === "create") {
      const [record] = await service.createWishlistItems([input.data])
      return new StepResponse(record, {
        entity: input.entity,
        action: input.action,
        id: record.id,
      })
    }
    const snapshot = await service.retrieveWishlistItem(input.id)
    if (input.action === "update") {
      const [record] = await service.updateWishlistItems([
        { selector: { id: input.id }, data: input.data },
      ])
      return new StepResponse(record, {
        entity: input.entity,
        action: input.action,
        id: input.id,
        snapshot,
      })
    }
    await service.deleteWishlistItems(input.id)
    return new StepResponse(snapshot, {
      entity: input.entity,
      action: input.action,
      id: input.id,
      snapshot,
    })
  },
  async (
    compensation: MutationCompensation | undefined,
    { container }: { container: MedusaContainer },
  ) => {
    if (!compensation) {
      return
    }

    if (compensation.entity === "reviews") {
      const service = container.resolve<LuxeReviewsModuleService>(
        LUXE_REVIEWS_MODULE,
      )
      if (compensation.action === "create") {
        await service.deleteReviews(compensation.id)
      } else if (compensation.action === "update") {
        await service.updateReviews([
          {
            selector: { id: compensation.id },
            data: recordData(compensation.snapshot) as ReviewData,
          },
        ])
      } else {
        await service.restoreReviews(compensation.id)
      }
      return
    }

    if (compensation.entity === "search-history") {
      const service = container.resolve<LuxeSearchHistoryModuleService>(
        LUXE_SEARCH_HISTORY_MODULE,
      )
      if (compensation.action === "create") {
        await service.deleteSearchHistoryEntries(compensation.id)
      } else if (compensation.action === "update") {
        await service.updateSearchHistoryEntries([
          {
            selector: { id: compensation.id },
            data: recordData(compensation.snapshot) as SearchHistoryData,
          },
        ])
      } else {
        await service.restoreSearchHistoryEntries(compensation.id)
      }
      return
    }

    const service = container.resolve<LuxeWishlistModuleService>(
      LUXE_WISHLIST_MODULE,
    )
    if (compensation.action === "create") {
      await service.deleteWishlistItems(compensation.id)
    } else if (compensation.action === "update") {
      await service.updateWishlistItems([
        {
          selector: { id: compensation.id },
          data: recordData(compensation.snapshot) as WishlistData,
        },
      ])
    } else {
      await service.restoreWishlistItems(compensation.id)
    }
  },
)

export const luxeEntityMutationWorkflow = createWorkflow(
  "luxe-entity-mutation",
  (input: LuxeEntityMutationInput) =>
    new WorkflowResponse(mutateEntityStep(input)),
)
