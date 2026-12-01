import { Heading } from "@modules/common/components/ui"

import ItemsPreviewTemplate from "@modules/cart/templates/preview"
import DiscountCode from "@modules/checkout/components/discount-code"
import CartTotals from "@modules/common/components/cart-totals"
import Divider from "@modules/common/components/divider"
import { HttpTypes } from "@medusajs/types"
import { listProducts } from "@lib/data/products"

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

  return (
    <div className="sticky top-0 flex flex-col-reverse small:flex-col gap-y-8 py-8 small:py-0 ">
      <div className="flex w-full flex-col rounded-card border border-line bg-surface p-6 shadow-card">
        <Divider className="my-6 small:hidden" />
        <Heading
          level="h2"
          className="flex flex-row items-baseline text-xl-semi"
        >
          In your Cart
        </Heading>
        <Divider className="my-6" />
        <CartTotals totals={cart} />
        <ItemsPreviewTemplate cart={cart} compareAtPrices={compareAtPrices} />
        <div className="my-6">
          <DiscountCode cart={cart} />
        </div>
      </div>
    </div>
  )
}

export default CheckoutSummary
