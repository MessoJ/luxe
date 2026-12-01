"use server"

import { sdk } from "@lib/config"
import { z } from "zod"

export type ReviewSummary = {
  product_id: string
  average_rating: number
  review_count: number
}

export async function getReviewSummaries(
  productIds: string[],
): Promise<ReviewSummary[]> {
  const ids = z.array(z.string().min(1)).max(100).parse(productIds)
  if (!ids.length) {
    return []
  }

  const response = await sdk.client.fetch<{
    summaries: ReviewSummary[]
  }>("/store/reviews/summary", {
    method: "GET",
    query: { product_ids: Array.from(new Set(ids)).join(",") },
    cache: "no-store",
  })
  return response.summaries
}
