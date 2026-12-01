import { describe, expect, it } from "vitest"
import { adminReviewUpdateSchema, reviewSubmissionSchema } from "../src/modules/luxe-reviews/validation"
import { wishlistItemSchema } from "../src/modules/luxe-wishlist/validation"
import {
  normalizeSearchQuery,
  partitionSearchHistory,
  getSearchAnalyticsCutoff,
  SEARCH_HISTORY_LIMIT,
  SEARCH_HISTORY_RETENTION_MS,
} from "../src/modules/luxe-search-history/policy"
import {
  adminSearchHistoryCreateSchema,
  searchHistoryInputSchema,
  searchAnalyticsInputSchema,
} from "../src/modules/luxe-search-history/validation"

describe("review, wishlist, and search-history policies", () => {
  it("requires order and product identifiers for customer reviews and permits controlled fit feedback", () => {
    const parsed = reviewSubmissionSchema.safeParse({
      order_id: "order_1",
      product_id: "prod_1",
      rating: 5,
      fit_feedback: "true_to_size",
      verified_purchase: false,
    })

    expect(parsed.success).toBe(true)
    if (parsed.success) {
      expect(parsed.data).not.toHaveProperty("verified_purchase")
    }
    expect(
      reviewSubmissionSchema.safeParse({
        order_id: "order_1",
        product_id: "prod_1",
        rating: 6,
      }).success,
    ).toBe(false)
  })

  it("requires a reason when review moderation is supplied as hidden or rejected", () => {
    expect(
      adminReviewUpdateSchema.safeParse({
        status: "rejected",
      }).success,
    ).toBe(false)
    expect(
      adminReviewUpdateSchema.safeParse({
        status: "rejected",
        moderation_reason: "Does not meet the publication guidelines.",
      }).success,
    ).toBe(true)
  })

  it("accepts an optional wishlist variant without exposing a customer id in input", () => {
    expect(
      wishlistItemSchema.safeParse({
        product_id: "prod_1",
        variant_id: null,
        customer_id: "cus_spoof",
      }).data,
    ).toEqual({ product_id: "prod_1", variant_id: null })
  })

  it("normalizes query deduplication and retains at most 10 searches for 90 days", () => {
    const now = Date.now()
    const entries = Array.from({ length: 12 }, (_, index) => ({
      id: `entry_${index}`,
      query: `Search ${index}`,
      normalized_query: `search ${index}`,
      created_at: new Date(now - index * 1000),
    }))
    entries.push({
      id: "expired",
      query: "Expired",
      normalized_query: "expired",
      created_at: new Date(now - SEARCH_HISTORY_RETENTION_MS - 1),
    })
    const result = partitionSearchHistory(entries, now)

    expect(normalizeSearchQuery("  Bras  ")).toBe("bras")
    expect(result.retained).toHaveLength(SEARCH_HISTORY_LIMIT)
    expect(result.overflow).toHaveLength(2)
    expect(result.expired.map((entry) => entry.id)).toEqual(["expired"])
  })

  it("accepts only authenticated-customer history inputs", () => {
    expect(searchHistoryInputSchema.safeParse({ query: "Bra" }).success).toBe(
      true,
    )
    expect(
      searchHistoryInputSchema.safeParse({
        query: "Bra",
        session_id: "0218ee34-69a7-4bfc-a0f8-d2f635e48e71",
      }).success,
    ).toBe(false)
    expect(
      adminSearchHistoryCreateSchema.safeParse({
        query: "Bra",
      }).success,
    ).toBe(false)
  })

  it("keeps analytics anonymous and enforces a rolling 12-month cutoff", () => {
    const now = Date.UTC(2024, 1, 29, 12)
    expect(getSearchAnalyticsCutoff(now).toISOString()).toBe(
      "2023-02-28T12:00:00.000Z",
    )
    expect(
      searchAnalyticsInputSchema.safeParse({
        query: "Bra",
        result_count: 0,
      }).success,
    ).toBe(true)
    expect(
      searchAnalyticsInputSchema.safeParse({
        query: "Bra",
        result_count: 0,
        customer_id: "cus_private",
      }).success,
    ).toBe(false)
  })
})
