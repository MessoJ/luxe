import { MedusaError } from "@medusajs/framework/utils"
import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { LUXE_REVIEWS_MODULE } from "../../../../modules/luxe-reviews/constants"
import type LuxeReviewsModuleService from "../../../../modules/luxe-reviews/service"
import { adminReviewUpdateSchema } from "../../../../modules/luxe-reviews/validation"
import { getAuthContext } from "../../../../lib/customer-identity"
import { luxeEntityMutationWorkflow } from "../../../../workflows/luxe-entity-mutations"

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const service = req.scope.resolve<LuxeReviewsModuleService>(LUXE_REVIEWS_MODULE)
  res.json({ review: await service.retrieveReview(req.params.id) })
}

export async function PATCH(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const parsed = adminReviewUpdateSchema.safeParse(req.body)
  if (!parsed.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, parsed.error.message)
  }
  if (
    (parsed.data.status === "hidden" || parsed.data.status === "rejected") &&
    !parsed.data.moderation_reason
  ) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "A moderation reason is required when hiding or rejecting a review.",
    )
  }

  const { result: review } = await luxeEntityMutationWorkflow(req.scope).run({
    input: {
      entity: "reviews",
      action: "update",
      id: req.params.id,
      data: {
        ...parsed.data,
        ...(parsed.data.status
          ? { moderator_id: getAuthContext(req)?.actor_id ?? null }
          : {}),
      },
    },
  })

  res.json({ review })
}

export const POST = PATCH

export async function DELETE(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const { result: review } = await luxeEntityMutationWorkflow(req.scope).run({
    input: { entity: "reviews", action: "delete", id: req.params.id },
  })
  res.status(200).json({ id: review.id, deleted: true })
}
