"use client"

import { HttpTypes } from "@medusajs/types"
import { getProductPrice } from "@lib/util/get-product-price"
import { getStoreMediaMetadataForUrl } from "@lib/util/store-media-metadata"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import StoreMediaImage from "@modules/common/components/store-media-image"
import dynamic from "next/dynamic"
import { ArrowRight, ChevronLeft, ChevronRight, Plus } from "lucide-react"
import { useState } from "react"

const QuickAddSheet = dynamic(
  () => import("@modules/store/components/quick-add-sheet"),
  { ssr: false }
)

export default function NewArrivalsSection({
  countryCode,
  products,
  editorialImageUrl,
}: {
  countryCode: string
  products: HttpTypes.StoreProduct[]
  editorialImageUrl?: string | null
}) {
  const [offset, setOffset] = useState(0)
  const [quickAddProduct, setQuickAddProduct] =
    useState<HttpTypes.StoreProduct | null>(null)

  if (!products.length) {
    return null
  }

  const pageSize = 3
  const maxOffset = Math.max(0, products.length - pageSize)
  const visibleProducts = products.slice(offset, offset + 4)

  return (
    <section
      className="border-t border-white/10 bg-[#100B09] px-4 py-14 text-[#F7EFE6] md:px-10 md:py-20"
      style={{
        contentVisibility: "auto",
        containIntrinsicSize: "auto 620px",
      }}
    >
      <div className="mx-auto grid max-w-[1280px] grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
        <div className="relative flex min-h-[340px] flex-col justify-end overflow-hidden rounded-card border border-white/10 bg-[#1B130F] p-6 md:p-8 lg:col-span-5">
          {editorialImageUrl ? (
            <StoreMediaImage
              metadata={null}
              originalUrl={editorialImageUrl}
              use="pdpGallery"
              alt="New Arrivals editorial showcase"
              className="absolute inset-0 size-full object-cover opacity-75"
            />
          ) : null}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0F0A08] via-[#0F0A08]/65 to-transparent" />
          <div className="relative z-10 max-w-[24rem]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D9B89A]">
              New arrivals
            </p>
            <h2 className="mt-2 font-serif text-[32px] font-normal leading-[38px] text-[#F7EFE6] md:text-[40px] md:leading-[44px]">
              Fresh Elegance, Just For You
            </h2>
            <p className="mt-3 text-[14px] leading-[20px] text-[#CFC3B8]">
              Discover our latest collection of seamless innerwear, delicate
              lace lingerie, and evening sleepwear.
            </p>
            <LocalizedClientLink
              href="/store"
              prefetch={false}
              className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-pill bg-[#E5C29F] px-6 text-[13px] font-medium text-[#1A120E] transition-colors hover:bg-[#F0D3B5]"
            >
              <span>Shop New Arrivals</span>
              <ArrowRight size={15} aria-hidden="true" />
            </LocalizedClientLink>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-4 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <LocalizedClientLink
              href="/store"
              prefetch={false}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#E5C29F] transition-colors hover:text-[#F7EFE6]"
            >
              <span>View Full Store</span>
              <ArrowRight size={14} aria-hidden="true" />
            </LocalizedClientLink>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous new arrivals"
                disabled={offset === 0}
                onClick={() => setOffset((prev) => Math.max(0, prev - 1))}
                className="flex size-10 items-center justify-center rounded-pill border border-white/15 bg-white/5 text-[#F7EFE6] transition-colors hover:bg-white/15 disabled:opacity-40"
              >
                <ChevronLeft size={18} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Next new arrivals"
                disabled={offset >= maxOffset}
                onClick={() =>
                  setOffset((prev) => Math.min(maxOffset, prev + 1))
                }
                className="flex size-10 items-center justify-center rounded-pill border border-white/15 bg-white/5 text-[#F7EFE6] transition-colors hover:bg-white/15 disabled:opacity-40"
              >
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            {visibleProducts.map((product, index) => {
              const { cheapestPrice } = getProductPrice({ product })
              const thumbnail = product.thumbnail ?? null

              return (
                <article
                  key={product.id}
                  className={`group flex flex-col justify-between rounded-card border border-white/10 bg-[#F4ECE4] p-2.5 text-[#111111] sm:p-3 ${
                    index >= 3 ? "sm:hidden" : ""
                  }`}
                >
                  <LocalizedClientLink
                    href={`/products/${product.handle}`}
                    prefetch={false}
                    className="relative block aspect-[4/5] overflow-hidden rounded-tile bg-[#ECE3DA]"
                  >
                    <StoreMediaImage
                      metadata={getStoreMediaMetadataForUrl(
                        product.metadata,
                        thumbnail
                      )}
                      originalUrl={thumbnail}
                      use="productTile"
                      alt={product.title}
                      className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </LocalizedClientLink>

                  <div className="mt-2.5 flex items-end justify-between gap-1.5 px-0.5 pb-0.5 sm:mt-3 sm:gap-2">
                    <div className="min-w-0">
                      <LocalizedClientLink
                        href={`/products/${product.handle}`}
                        prefetch={false}
                        className="block truncate text-[13px] font-medium leading-[18px] text-[#111111] hover:underline sm:text-[14px] sm:leading-[20px]"
                      >
                        {product.title}
                      </LocalizedClientLink>
                      {cheapestPrice?.calculated_price ? (
                        <p className="mt-0.5 text-[13px] font-bold leading-[18px] text-[#111111] sm:text-[14px] sm:leading-[20px]">
                          {cheapestPrice.calculated_price}
                        </p>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      aria-label={`Quick add ${product.title}`}
                      onClick={() => setQuickAddProduct(product)}
                      className="flex size-8 shrink-0 items-center justify-center rounded-pill border border-[#111111]/15 bg-white text-[#111111] shadow-card transition-colors hover:bg-[#111111] hover:text-white sm:size-9"
                    >
                      <Plus size={15} aria-hidden="true" />
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        </div>
      </div>

      {quickAddProduct ? (
        <QuickAddSheet
          countryCode={countryCode}
          product={quickAddProduct}
          open={Boolean(quickAddProduct)}
          onOpenChange={(open) => {
            if (!open) {
              setQuickAddProduct(null)
            }
          }}
        />
      ) : null}
    </section>
  )
}
