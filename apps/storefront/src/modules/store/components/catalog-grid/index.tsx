import { getProductPrice } from "@lib/util/get-product-price"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import Image from "next/image"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { getStoreImageUrl } from "@lib/util/get-store-image-url"
import { BLUR_PLACEHOLDER } from "@lib/util/image-blur"

const getCompareAtPrice = (product: HttpTypes.StoreProduct) => {
  const amount = product.metadata?.compare_at_price_kes
  return typeof amount === "number" && Number.isSafeInteger(amount) && amount > 0
    ? amount
    : null
}

export default function CatalogGrid({
  products,
  currencyCode,
  compact = false,
}: {
  products: HttpTypes.StoreProduct[]
  currencyCode: string
  compact?: boolean
}) {
  if (!products.length) {
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <h2 className="text-xl font-semibold text-ink">No pieces to show yet</h2>
        <p className="mt-3 text-[15px] leading-[22px] text-ink-muted">
          New pieces will appear here when they are available.
        </p>
      </div>
    )
  }

  const grid = (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-7 md:grid-cols-3 md:gap-x-6 md:gap-y-10">
      {products.map((product, index) => {
        const { cheapestPrice } = getProductPrice({ product })
        const compareAt = getCompareAtPrice(product)
        const currentPrice = cheapestPrice?.calculated_price_number
        const percentageOff =
          compareAt && currentPrice && compareAt > currentPrice
            ? Math.round(((compareAt - currentPrice) / compareAt) * 100)
            : null

        return (
          <li key={product.id}>
            <LocalizedClientLink
              href={`/products/${product.handle}`}
              className="group block rounded-card focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
              aria-label={`View ${product.title}`}
            >
              <div className="relative aspect-[4/5] overflow-hidden rounded-card bg-surface-muted">
                {product.thumbnail ? (
                  <Image
                    src={getStoreImageUrl(product.thumbnail)}
                    alt={product.title}
                    fill
                    preload={index === 0}
                    sizes="(max-width: 767px) 48vw, 30vw"
                    loading={index < 3 ? "eager" : "lazy"}
                    className="object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                    placeholder="blur"
                    blurDataURL={BLUR_PLACEHOLDER}
                  />
                ) : (
                  <div className="flex size-full items-center justify-center px-5 text-center text-sm text-ink-muted">
                    Image unavailable
                  </div>
                )}
                {percentageOff ? (
                  <span className="absolute left-3 top-3 rounded-pill bg-accent px-3 py-1 text-xs font-semibold text-white">
                    {percentageOff}% off
                  </span>
                ) : null}
              </div>
              <div className="mt-3">
                <h2 className="line-clamp-2 text-[15px] leading-[22px] text-ink">
                  {product.title}
                </h2>
                {cheapestPrice ? (
                  <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <span className="text-[15px] font-bold leading-[22px] text-ink">
                      {cheapestPrice.calculated_price}
                    </span>
                    {percentageOff && compareAt ? (
                      <span className="text-[13px] leading-[18px] text-ink-muted line-through">
                        {convertToLocale({
                          amount: compareAt,
                          currency_code: currencyCode,
                        })}
                      </span>
                    ) : null}
                  </div>
                ) : (
                  <p className="mt-1 text-[13px] leading-[18px] text-ink-muted">
                    Price unavailable
                  </p>
                )}
              </div>
            </LocalizedClientLink>
          </li>
        )
      })}
    </ul>
  )

  if (compact) {
    return grid
  }

  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 pt-6 md:px-10 md:pb-16 md:pt-10">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <p className="text-[13px] leading-[18px] text-ink-muted">
            Luxe &amp; Lace
          </p>
          <h1 className="mt-1 text-[28px] font-bold leading-8 text-ink">
            All pieces
          </h1>
        </div>
        <p className="text-[13px] leading-[18px] text-ink-muted">
          {products.length} {products.length === 1 ? "piece" : "pieces"}
        </p>
      </div>
      {grid}
    </div>
  )
}
