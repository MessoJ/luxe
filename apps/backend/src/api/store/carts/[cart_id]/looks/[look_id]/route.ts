import {
  ContainerRegistrationKeys,
  MedusaError,
  QueryContext,
} from "@medusajs/framework/utils"
import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { addToCartWorkflow } from "@medusajs/medusa/core-flows"
import { LUXE_LOOKS_MODULE } from "../../../../../../modules/luxe-looks/constants"
import type LuxeLooksModuleService from "../../../../../../modules/luxe-looks/service"
import { allocateBundlePrice } from "../../../../../../modules/luxe-looks/price-allocation"
import { bundleCartInputSchema } from "../../../../../../modules/luxe-looks/validation"

type ProductRow = {
  id: string
  status?: string
  variants?: {
    id: string
    calculated_price?: {
      calculated_amount?: number | null
      original_amount?: number | null
    } | null
  }[] | null
}

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const body =
    typeof req.body === "object" &&
    req.body !== null &&
    !Array.isArray(req.body)
      ? req.body
      : {}
  const parsed = bundleCartInputSchema.safeParse({
    ...body,
    cart_id: req.params.cart_id,
  })
  if (!parsed.success) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      parsed.error.message,
    )
  }

  const service = req.scope.resolve<LuxeLooksModuleService>(LUXE_LOOKS_MODULE)
  const look = await service.retrieveLook(req.params.look_id)
  if (look.status !== "published") {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Look "${req.params.look_id}" was not found.`,
    )
  }

  const [lookItemsResult, cartResult] = await Promise.all([
    service.listLookItems({ look_id: look.id }),
    req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({
      entity: "cart",
      fields: ["id", "currency_code"],
      filters: { id: parsed.data.cart_id },
    }),
  ])
  const lookItems = lookItemsResult.sort(
    (left, right) => left.position - right.position,
  )
  if (lookItems.length < 2 || lookItems.length > 3) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "A look must contain two or three pieces before it can be added to a cart.",
    )
  }

  const cart = cartResult.data[0]
  if (!cart) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Cart "${parsed.data.cart_id}" was not found.`,
    )
  }
  if (cart.currency_code?.toLowerCase() !== "kes") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Luxe & Lace look bundles can only be added to a KES cart.",
    )
  }

  const requestedByItemId = new Map(
    parsed.data.pieces.map((piece) => [piece.look_item_id, piece.variant_id]),
  )
  if (
    requestedByItemId.size !== lookItems.length ||
    lookItems.some((item) => !requestedByItemId.has(item.id))
  ) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Select exactly one variant for every piece in the look.",
    )
  }

  const productsById = new Map<string, ProductRow>()
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const productIds = [...new Set(lookItems.map((item) => item.product_id))]
  const { data: products } = await query.graph({
    entity: "product",
    fields: [
      "id",
      "status",
      "variants.id",
      "variants.calculated_price.calculated_amount",
      "variants.calculated_price.original_amount",
    ],
    filters: { id: productIds },
    context: {
      variants: {
        calculated_price: QueryContext({ currency_code: "kes" }),
      },
    },
  })
  for (const product of products as ProductRow[]) {
    productsById.set(product.id, product)
  }

  const chosen = lookItems.map((item) => {
    const product = productsById.get(item.product_id)
    const variantId = requestedByItemId.get(item.id)
    const variant = product?.variants?.find(
      (candidate) => candidate.id === variantId,
    )
    const unitPrice =
      variant?.calculated_price?.original_amount ??
      variant?.calculated_price?.calculated_amount
    if (!variant || typeof unitPrice !== "number" || !Number.isSafeInteger(unitPrice)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `The selected variant is not a priced variant of look piece ${item.position}.`,
      )
    }
    if (product?.status !== "published") {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Product for look piece ${item.position} is not published.`,
      )
    }

    return {
      item,
      variant_id: variant.id,
      unitPrice,
    }
  })
  const allocatedPrices = allocateBundlePrice(
    look.bundle_price_kes,
    chosen.map(({ item, unitPrice }) => ({
      id: item.id,
      quantity: item.quantity,
      unitPrice,
    })),
  )

  await addToCartWorkflow(req.scope).run({
    input: {
      cart_id: parsed.data.cart_id,
      items: chosen.map(({ item, variant_id }, index) => ({
        variant_id,
        quantity: item.quantity,
        unit_price: allocatedPrices[index],
        is_discountable: false,
        metadata: {
          luxe_look_id: look.id,
          luxe_look_item_id: item.id,
        },
      })),
    },
  })

  const { data: updatedCarts } = await query.graph({
    entity: "cart",
    fields: ["id", "items.id", "items.variant_id", "items.quantity", "items.unit_price", "items.is_discountable", "items.metadata"],
    filters: { id: parsed.data.cart_id },
  })
  res.status(200).json({ cart: updatedCarts[0] })
}
