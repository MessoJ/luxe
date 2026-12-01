import { clx } from "@modules/common/components/ui"

import { getProductPrice } from "@lib/util/get-product-price"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"

export default function ProductPrice({
  product,
  variant,
}: {
  product: HttpTypes.StoreProduct
  variant?: HttpTypes.StoreProductVariant
}) {
  const { cheapestPrice, variantPrice } = getProductPrice({
    product,
    variantId: variant?.id,
  })

  const selectedPrice = variant ? variantPrice : cheapestPrice
  const compareAtPrice = product.metadata?.compare_at_price_kes
  const compareAt =
    typeof compareAtPrice === "number" &&
    Number.isSafeInteger(compareAtPrice) &&
    compareAtPrice > 0
      ? compareAtPrice
      : null

  if (!selectedPrice) {
    return (
      <p className="text-[13px] leading-[18px] text-ink-muted">
        Price unavailable
      </p>
    )
  }

  const currentPrice = selectedPrice.calculated_price_number
  const isDiscounted = compareAt !== null && compareAt > currentPrice
  const percentageOff = isDiscounted
    ? Math.round(((compareAt - currentPrice) / compareAt) * 100)
    : null

  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-2 text-ink">
      {!variant ? (
        <span className="mr-1 text-[13px] leading-[18px] text-ink-muted">
          From
        </span>
      ) : null}
      <span
        className={clx("text-[17px] font-bold leading-[22px]", {
          "text-accent": isDiscounted,
        })}
        data-testid="product-price"
        data-value={currentPrice}
      >
        {selectedPrice.calculated_price}
      </span>
      {isDiscounted && compareAt ? (
        <>
          <span
            className="text-[15px] leading-[22px] text-ink-muted line-through"
            data-testid="original-product-price"
            data-value={compareAt}
          >
            {convertToLocale({
              amount: compareAt,
              currency_code: selectedPrice.currency_code,
            })}
          </span>
          <span className="rounded-pill bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent">
            {percentageOff}% off
          </span>
        </>
      ) : null}
    </div>
  )
}
