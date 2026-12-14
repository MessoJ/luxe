import {
  calculateShippingOptionsPricesWorkflow,
  listShippingOptionsForCartWithPricingWorkflow,
} from "@medusajs/medusa/core-flows"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import type { MedusaContainer } from "@medusajs/framework/types"
import { StepResponse } from "@medusajs/framework/workflows-sdk"
import { getLuxeStorefrontSettings } from "../lib/storefront-settings"

async function getCartItemTotal(
  cartId: string,
  container: MedusaContainer
) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: carts } = await query.graph({
    entity: "cart",
    filters: { id: cartId },
    fields: ["id", "item_total"],
  })
  const cart = carts[0]

  if (!cart) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Cart "${cartId}" was not found while calculating shipping.`
    )
  }

  const itemTotal = Number(cart.item_total)
  if (!Number.isFinite(itemTotal) || itemTotal < 0) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "The cart's discounted tax-inclusive item total is invalid."
    )
  }

  return itemTotal
}

const setShippingPricingContext = async (
  { input }: { input: { cart_id: string } },
  { container }: { container: MedusaContainer }
) => {
  const [luxeCartItemTotal, settings] = await Promise.all([
    getCartItemTotal(input.cart_id, container),
    getLuxeStorefrontSettings(container),
  ])

  return new StepResponse({
    luxe_cart_item_total: luxeCartItemTotal,
    luxe_free_delivery_threshold_kes: settings.free_delivery_threshold.amount,
  })
}

calculateShippingOptionsPricesWorkflow.hooks.setCalculatedShippingPricingContext(
  setShippingPricingContext
)
listShippingOptionsForCartWithPricingWorkflow.hooks.setCalculatedShippingPricingContext(
  setShippingPricingContext
)
