import { MedusaError } from "@medusajs/framework/utils"
import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { LUXE_REVIEWS_MODULE } from "../../../modules/luxe-reviews/constants"
import type LuxeReviewsModuleService from "../../../modules/luxe-reviews/service"
import { adminReviewCreateSchema } from "../../../modules/luxe-reviews/validation"
import { luxeEntityMutationWorkflow } from "../../../workflows/luxe-entity-mutations"

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const service = req.scope.resolve<LuxeReviewsModuleService>(LUXE_REVIEWS_MODULE)
  res.json({ reviews: await service.listReviews() })
}

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const parsed = adminReviewCreateSchema.safeParse(req.body)
  if (!parsed.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, parsed.error.message)
  }
  const { result: review } = await luxeEntityMutationWorkflow(req.scope).run({
    input: {
      entity: "reviews",
      action: "create",
      data: {
        ...parsed.data,
        status: "pending",
        verified_purchase: false,
      },
    },
  })

  res.status(201).json({ review })
}
