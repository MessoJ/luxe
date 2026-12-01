import { updateCartPromotionsWorkflow } from "@medusajs/medusa/core-flows"
import {
  ContainerRegistrationKeys,
  MedusaError,
  PromotionActions,
} from "@medusajs/framework/utils"
import { StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  LUXE_PROMOTION_CODES,
  LUXE_PROMOTION_CONTEXT,
} from "../data/luxe-approved-promotions"
import { isGuestEmailVerified, normalizeEmail } from "../lib/guest-email-verification"

type PromotionLine = {
  quantity?: number
  unit_price?: number | string | null
  subtotal?: number | string | null
  is_discountable?: boolean
  metadata?: Record<string, unknown> | null
  product?: {
    categories?: { id?: string }[] | null
  } | null
}

type PromotionCart = {
  id: string
  email?: string | null
  customer?: {
    id?: string
    email?: string | null
    has_account?: boolean
  } | null
  customer_id?: string | null
  metadata?: Record<string, unknown> | null
  item_subtotal?: number | string | null
  items?: PromotionLine[] | null
}

function amount(value: number | string | null | undefined): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
}

async function hasPreviousOrder(
  query: ReturnType<typeof getQuery>,
  cart: PromotionCart,
): Promise<boolean> {
  const customerId = cart.customer?.id ?? cart.customer_id
  const email = normalizeEmail(cart.email ?? cart.customer?.email ?? "")
  if (!customerId && !email) {
    return true
  }

  const { data: orders } = await query.graph({
    entity: "order",
    fields: ["id"],
    filters: customerId ? { customer_id: customerId } : { email },
  })
  return orders.length > 0
}

function getQuery(container: {
  resolve(key: string): unknown
}) {
  return container.resolve(ContainerRegistrationKeys.QUERY) as {
    graph(input: Record<string, unknown>): Promise<{ data: any[] }>
  }
}

async function isWelcomeEligible(
  query: ReturnType<typeof getQuery>,
  cart: PromotionCart,
): Promise<boolean> {
  const email = cart.email ?? cart.customer?.email
  const hasVerifiedAccount = cart.customer?.has_account === true
  const hasVerifiedGuestEmail =
    !hasVerifiedAccount &&
    isGuestEmailVerified(cart.id, email, cart.metadata)

  return (
    amount(cart.item_subtotal) >= 2000 &&
    !((await hasPreviousOrder(query, cart))) &&
    (hasVerifiedAccount || hasVerifiedGuestEmail)
  )
}

async function getEligiblePanties(
  query: ReturnType<typeof getQuery>,
  cart: PromotionCart,
): Promise<{ quantity: number; subtotal: number }> {
  const { data: categories } = await query.graph({
    entity: "product_category",
    fields: ["id"],
    filters: { handle: "panties" },
  })
  const pantiesCategoryId = categories[0]?.id
  if (!pantiesCategoryId) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      'The required "panties" product category is missing.',
    )
  }

  return (cart.items ?? []).reduce<{ quantity: number; subtotal: number }>(
    (total, item) => {
      const categories = item.product?.categories ?? []
      if (
        item.is_discountable === false ||
        item.metadata?.luxe_look_id ||
        !categories.some((category) => category.id === pantiesCategoryId)
      ) {
        return total
      }

      const quantity = Math.max(0, Math.floor(amount(item.quantity)))
      return {
        quantity: total.quantity + quantity,
        subtotal:
          total.subtotal +
          amount(item.subtotal ?? item.unit_price) *
            (item.subtotal == null ? quantity : 1),
      }
    },
    { quantity: 0, subtotal: 0 },
  )
}

async function getPromotionContext(
  container: { resolve(key: string): unknown },
  cart: PromotionCart,
  promoCodes: string[],
): Promise<Record<string, string>> {
  const query = getQuery(container)
  const { data: pantyPromotions } = await query.graph({
    entity: "promotion",
    fields: ["id"],
    filters: { code: LUXE_PROMOTION_CODES.panties },
  })
  const panties = pantyPromotions.length
    ? await getEligiblePanties(query, cart)
    : { quantity: 0, subtotal: 0 }
  const welcomeEligible = await isWelcomeEligible(query, cart)
  const manualCode = promoCodes[0]?.toUpperCase()
  const welcomeDiscount =
    manualCode === LUXE_PROMOTION_CODES.welcome && welcomeEligible
      ? amount(cart.item_subtotal) * 0.1
      : 0
  const pantiesDiscount =
    panties.quantity >= 3 ? panties.subtotal * 0.15 : 0
  const welcomeWinsStacking =
    welcomeDiscount > 0 && welcomeDiscount >= pantiesDiscount
  const pantiesWinStacking = pantiesDiscount > welcomeDiscount

  return {
    [LUXE_PROMOTION_CONTEXT.welcomeEligible]:
      welcomeEligible && welcomeWinsStacking ? "true" : "false",
    [LUXE_PROMOTION_CONTEXT.pantiesEligible]:
      panties.quantity >= 3 && pantiesWinStacking ? "true" : "false",
  }
}

updateCartPromotionsWorkflow.hooks.validate(
  async ({ input, cart }, { container }) => {
    const promoCodes = input.promo_codes ?? []
    if (
      input.action !== PromotionActions.REMOVE &&
      promoCodes.length > 1
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Only one promotion code can be used per order.",
      )
    }

    if (
      input.action === PromotionActions.REMOVE ||
      promoCodes[0]?.toUpperCase() !== LUXE_PROMOTION_CODES.welcome
    ) {
      return
    }

    const query = getQuery(container)
    if (amount(cart.item_subtotal) < 2000) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "WELCOME10 requires at least KES 2,000 in tax-inclusive item subtotal; shipping does not count.",
      )
    }
    if (await hasPreviousOrder(query, cart as PromotionCart)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "WELCOME10 is available only on your first order.",
      )
    }

    const typedCart = cart as PromotionCart
    if (
      typedCart.customer?.has_account !== true &&
      !isGuestEmailVerified(
        typedCart.id,
        typedCart.email,
        typedCart.metadata,
      )
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Verify your checkout email before applying WELCOME10.",
      )
    }
  },
)

updateCartPromotionsWorkflow.hooks.setPromotionContext(
  async ({ cart, promo_codes }, { container }) =>
    new StepResponse(
      await getPromotionContext(
        container,
        cart as PromotionCart,
        promo_codes,
      ),
    ),
)
