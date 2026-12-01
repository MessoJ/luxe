import { MedusaError } from "@medusajs/framework/utils"
import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { LUXE_REVIEWS_MODULE } from "../../../../modules/luxe-reviews/constants"
import type LuxeReviewsModuleService from "../../../../modules/luxe-reviews/service"

const querySchema = z.object({
  product_ids: z.string().trim().min(1).max(8192),
})

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const parsed = querySchema.safeParse(req.query)
  if (!parsed.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, parsed.error.message)
  }

  const productIds = Array.from(new Set(parsed.data.product_ids.split(",")))
    .map((id) => id.trim())
    .filter(Boolean)
  if (!productIds.length || productIds.length > 100) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Provide between 1 and 100 product IDs.",
    )
  }

  const service = req.scope.resolve<LuxeReviewsModuleService>(
    LUXE_REVIEWS_MODULE,
  )
  const reviews = await service.listReviews({
    product_id: productIds,
    status: "approved",
    verified_purchase: true,
  })
  const counts = new Map<string, { total: number; count: number }>()

  for (const review of reviews) {
    const summary = counts.get(review.product_id) ?? { total: 0, count: 0 }
    summary.total += review.rating
    summary.count += 1
    counts.set(review.product_id, summary)
  }

  res.json({
    summaries: Array.from(counts, ([product_id, summary]) => ({
      product_id,
      average_rating: summary.total / summary.count,
      review_count: summary.count,
    })),
  })
}
