"use client"

import { HttpTypes } from "@medusajs/types"
import { getProductPrice } from "@lib/util/get-product-price"
import { getStoreMediaMetadataForUrl } from "@lib/util/store-media-metadata"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import StoreMediaImage from "@modules/common/components/store-media-image"
import dynamic from "next/dynamic"
import { ArrowRight, Plus } from "lucide-react"
import { useState } from "react"

const QuickAddSheet = dynamic(
  () => import("@modules/store/components/quick-add-sheet"),
  { ssr: false }
)

export type CategoryRow = {
  id: string
  name: string
  handle: string
  products: HttpTypes.StoreProduct[]
}

export default function CategoryProductRows({
  countryCode,
  rows,
}: {
  countryCode: string
  rows: CategoryRow[]
}) {
  const [quickAddProduct, setQuickAddProduct] =
    useState<HttpTypes.StoreProduct | null>(null)

  if (!rows.length) {
    return null
  }

  return (
    <section
      className="border-t border-white/10 bg-[#120D0B] px-4 py-12 text-[#F7EFE6] md:px-10 md:py-16"
      style={{
        contentVisibility: "auto",
        containIntrinsicSize: "auto 1400px",
      }}
    >
      <div className="mx-auto max-w-[1280px] space-y-12">
        {rows.map((row) => (
          <div key={row.id}>
            <div className="mb-5 flex items-baseline justify-between gap-4">
              <h2 className="font-serif text-[24px] font-normal leading-[30px] text-[#F7EFE6] md:text-[32px] md:leading-[38px]">
                {row.name}
              </h2>
              <LocalizedClientLink
                href={`/categories/${row.handle}`}
                prefetch={false}
                className="inline-flex min-h-11 shrink-0 items-center gap-1.5 px-1 text-[13px] font-medium text-[#E5C29F] transition-colors hover:text-[#F7EFE6]"
              >
                <span>Shop {row.name}</span>
                <ArrowRight size={14} aria-hidden="true" />
              </LocalizedClientLink>
            </div>

            <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
              {row.products.slice(0, 4).map((product, index) => {
                const { cheapestPrice } = getProductPrice({ product })
                const thumbnail = product.thumbnail ?? null

                return (
                  <article
                    key={product.id}
                    className={`group flex flex-col justify-between rounded-card border border-white/10 bg-[#F4ECE4] p-2.5 text-[#111111] md:p-3 ${
                      index >= 2 ? "hidden md:flex" : ""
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

                    <div className="mt-2.5 flex items-end justify-between gap-1.5 px-0.5 pb-0.5 md:mt-3 md:gap-2">
                      <div className="min-w-0">
                        <LocalizedClientLink
                          href={`/products/${product.handle}`}
                          prefetch={false}
                          className="block truncate text-[13px] font-medium leading-[18px] text-[#111111] hover:underline md:text-[14px] md:leading-[20px]"
                        >
                          {product.title}
                        </LocalizedClientLink>
                        {cheapestPrice?.calculated_price ? (
                          <p className="mt-0.5 text-[13px] font-bold leading-[18px] text-[#111111] md:text-[14px] md:leading-[20px]">
                            {cheapestPrice.calculated_price}
                          </p>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        aria-label={`Quick add ${product.title}`}
                        onClick={() => setQuickAddProduct(product)}
                        className="flex size-8 shrink-0 items-center justify-center rounded-pill border border-[#111111]/15 bg-white text-[#111111] shadow-card transition-colors hover:bg-[#111111] hover:text-white md:size-9"
                      >
                        <Plus size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          </div>
        ))}

        <div className="flex justify-center pt-2">
          <LocalizedClientLink
            href="/store"
            prefetch={false}
            className="inline-flex min-h-11 items-center gap-2 rounded-pill bg-[#E5C29F] px-8 text-[14px] font-medium text-[#1A120E] transition-colors hover:bg-[#F0D3B5]"
          >
            <span>Explore Full Store</span>
            <ArrowRight size={16} aria-hidden="true" />
          </LocalizedClientLink>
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
