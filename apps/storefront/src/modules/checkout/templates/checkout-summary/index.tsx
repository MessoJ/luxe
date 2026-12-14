import { Heading } from "@modules/common/components/ui"

import ItemsPreviewTemplate from "@modules/cart/templates/preview"
import DiscountCode from "@modules/checkout/components/discount-code"
import MobileSummaryAccordion from "@modules/checkout/components/mobile-summary-accordion"
import CartTotals from "@modules/common/components/cart-totals"
import { HttpTypes } from "@medusajs/types"
import { listProducts } from "@lib/data/products"
import MarketingEventTrigger from "@modules/marketing/components/marketing-event-trigger"

const CheckoutSummary = async ({
  cart,
  countryCode,
}: {
  cart: HttpTypes.StoreCart
  countryCode: string
}) => {
  const productIds = Array.from(
    new Set(
      (cart.items ?? [])
        .map((item) => item.product_id ?? item.product?.id)
        .filter((id): id is string => typeof id === "string"),
    ),
  )
  const { response } = productIds.length
    ? await listProducts({
        countryCode,
        queryParams: { id: productIds, limit: productIds.length },
      })
    : { response: { products: [], count: 0 } }
  const compareAtPrices = Object.fromEntries(
    response.products.flatMap((product) =>
      (product.variants ?? []).flatMap((variant) => {
        const price = variant.calculated_price
        const metadataCompareAt = product.metadata?.compare_at_price_kes
        const compareAtPrice = Math.max(
          price?.original_amount ?? 0,
          typeof metadataCompareAt === "number" &&
            Number.isSafeInteger(metadataCompareAt) &&
            metadataCompareAt > 0
            ? metadataCompareAt
            : 0,
        )
        if (
          price?.calculated_amount != null &&
          compareAtPrice > price.calculated_amount
        ) {
          return [[variant.id, compareAtPrice] as const]
        }
        return []
      }),
    ),
  )

  const categoryByProductId = new Map(
    response.products.map((product) => [
      product.id,
      product.categories?.[0]?.name ?? null,
    ]),
  )

  const totalItems = (cart.items ?? []).reduce(
    (sum, item) => sum + (item.quantity || 1),
    0,
  )

  return (
    <div className="flex flex-col">
      <MarketingEventTrigger
        name="InitiateCheckout"
        cartId={cart.id}
        valueKes={Number(cart.total ?? cart.item_total ?? 0) || 0}
        currency={cart.currency_code?.toUpperCase() || "KES"}
        items={(cart.items ?? [])
          .filter((item) => Boolean(item.product_id))
          .map((item) => ({
            product_id: item.product_id!,
            category: categoryByProductId.get(item.product_id!) ?? null,
            quantity: item.quantity || 1,
            price_kes: Number(item.unit_price ?? 0) || 0,
          }))}
      />
      <MobileSummaryAccordion
        itemCount={totalItems}
        total={Number(cart.total ?? 0) || 0}
        currencyCode={cart.currency_code}
      >
        <div className="flex items-center justify-between border-b border-line pb-4">
          <Heading
            level="h2"
            className="text-[20px] font-bold leading-[26px] text-ink"
          >
            In your Cart
          </Heading>
          <span className="rounded-pill bg-surface-muted px-3 py-1 text-[12px] font-medium tabular-nums text-ink-muted">
            {totalItems === 1 ? "1 item" : `${totalItems} items`}
          </span>
        </div>

        <ItemsPreviewTemplate cart={cart} compareAtPrices={compareAtPrices} />

        <div className="mt-5">
          <CartTotals totals={cart} />
        </div>

        <div className="mt-5">
          <DiscountCode cart={cart} />
        </div>
      </MobileSummaryAccordion>
    </div>
  )
}

export default CheckoutSummary
