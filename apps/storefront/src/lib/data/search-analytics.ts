"use server"

import { sdk } from "@lib/config"
import { z } from "zod"

const searchAnalyticsSchema = z.object({
  query: z.string().trim().min(1).max(160),
  result_count: z.number().int().min(0),
})

export async function recordAnonymousSearchAnalytics(
  query: string,
  resultCount: number,
): Promise<void> {
  const input = searchAnalyticsSchema.parse({
    query,
    result_count: resultCount,
  })
  await sdk.client.fetch("/store/search-analytics", {
    method: "POST",
    body: input,
    cache: "no-store",
  })
}
