import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { LUXE_WISHLIST_MODULE } from "../../../modules/luxe-wishlist/constants"
import type LuxeWishlistModuleService from "../../../modules/luxe-wishlist/service"
import { wishlistItemSchema } from "../../../modules/luxe-wishlist/validation"
import { requireCustomerId } from "../../../lib/customer-identity"
import { luxeEntityMutationWorkflow } from "../../../workflows/luxe-entity-mutations"

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const customerId = requireCustomerId(req)
  const service = req.scope.resolve<LuxeWishlistModuleService>(LUXE_WISHLIST_MODULE)
  res.json({
    items: await service.listWishlistItems({ customer_id: customerId }),
  })
}

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const customerId = requireCustomerId(req)
  const parsed = wishlistItemSchema.safeParse(req.body)
  if (!parsed.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, parsed.error.message)
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "status"],
    filters: { id: parsed.data.product_id },
  })
  if (!products[0] || products[0].status !== "published") {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Product "${parsed.data.product_id}" was not found.`,
    )
  }

  const service = req.scope.resolve<LuxeWishlistModuleService>(LUXE_WISHLIST_MODULE)
  const variantId = parsed.data.variant_id ?? null
  const existing = await service.listWishlistItems({
    customer_id: customerId,
    product_id: parsed.data.product_id,
    variant_id: variantId,
  })
  if (existing.length) {
    res.status(200).json({ item: existing[0] })
    return
  }

  const { result: item } = await luxeEntityMutationWorkflow(req.scope).run({
    input: {
      entity: "wishlist",
      action: "create",
      data: {
        customer_id: customerId,
        product_id: parsed.data.product_id,
        variant_id: variantId,
      },
    },
  })
  res.status(201).json({ item })
}
