import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { LUXE_REVIEWS_MODULE } from "../../../../../modules/luxe-reviews/constants"
import type LuxeReviewsModuleService from "../../../../../modules/luxe-reviews/service"
import { reviewSubmissionSchema } from "../../../../../modules/luxe-reviews/validation"
import { requireCustomerId } from "../../../../../lib/customer-identity"
import { luxeEntityMutationWorkflow } from "../../../../../workflows/luxe-entity-mutations"

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const service = req.scope.resolve<LuxeReviewsModuleService>(LUXE_REVIEWS_MODULE)
  const reviews = await service.listReviews({
    product_id: req.params.product_id,
    status: "approved",
    verified_purchase: true,
  })
  res.json({ reviews })
}

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const customerId = requireCustomerId(req)
  const body =
    typeof req.body === "object" &&
    req.body !== null &&
    !Array.isArray(req.body)
      ? req.body
      : {}
  const parsed = reviewSubmissionSchema.safeParse({
    ...body,
    product_id: req.params.product_id,
  })
  if (!parsed.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, parsed.error.message)
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: orders } = await query.graph({
    entity: "order",
    fields: ["id", "customer_id", "status", "items.product_id"],
    filters: { id: parsed.data.order_id },
  })
  const order = orders[0]
  if (
    !order ||
    order.customer_id !== customerId ||
    order.status !== "completed" ||
    !order.items?.some(
      (item: { product_id?: string | null } | null) =>
        item?.product_id === parsed.data.product_id,
    )
  ) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "A completed purchase of this product could not be verified.",
    )
  }

  const reviewService = req.scope.resolve<LuxeReviewsModuleService>(LUXE_REVIEWS_MODULE)
  const existing = await reviewService.listReviews({
    customer_id: customerId,
    order_id: order.id,
    product_id: parsed.data.product_id,
  })
  if (existing.length) {
    throw new MedusaError(
      MedusaError.Types.DUPLICATE_ERROR,
      "A review for this product and order already exists.",
    )
  }

  const { result: review } = await luxeEntityMutationWorkflow(req.scope).run({
    input: {
      entity: "reviews",
      action: "create",
      data: {
        ...parsed.data,
        customer_id: customerId,
        status: "pending",
        verified_purchase: true,
      },
    },
  })
  res.status(201).json({ review })
}
