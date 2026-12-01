import { z } from "@medusajs/framework/zod"

export const searchHistoryInputSchema = z.object({
  query: z.string().trim().min(1).max(160),
}).strict()

export const searchAnalyticsInputSchema = z.object({
  query: z.string().trim().min(1).max(160),
  result_count: z.number().int().min(0),
}).strict()

export const adminSearchHistoryCreateSchema = searchHistoryInputSchema.extend({
  customer_id: z.string().min(1),
})

export const adminSearchHistoryUpdateSchema = z
  .object({
    query: z.string().trim().min(1).max(160).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "A search query is required.",
  })
