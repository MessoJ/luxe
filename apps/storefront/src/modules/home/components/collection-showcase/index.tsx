import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import StoreMediaImage from "@modules/common/components/store-media-image"
import { getStoreMediaMetadataForUrl } from "@lib/util/store-media-metadata"
import { ArrowRight } from "lucide-react"

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export default function CollectionShowcase({
  categories,
}: {
  categories: HttpTypes.StoreProductCategory[]
}) {
  const featuredHandles = new Set(["bras", "lingerie", "sleepwear"])
  const featured = categories.filter(
    (category) =>
      !category.parent_category_id && featuredHandles.has(category.handle)
  )
  const cards = (featured.length >= 3 ? featured : categories).slice(0, 3)

  if (!cards.length) {
    return null
  }

  return (
    <section
      className="border-t border-white/10 bg-[#140E0C] px-4 py-14 text-[#F7EFE6] md:px-10 md:py-20"
      style={{
        contentVisibility: "auto",
        containIntrinsicSize: "auto 520px",
      }}
    >
      <div className="mx-auto max-w-[1280px]">
        <div className="mb-8 flex flex-col justify-between gap-4 md:mb-10 md:flex-row md:items-end">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D9B89A]">
              Explore our collections
            </p>
            <h2 className="mt-2 font-serif text-[32px] font-normal leading-[38px] text-[#F7EFE6] md:text-[42px] md:leading-[48px]">
              Indulge in Luxury
            </h2>
          </div>
          <LocalizedClientLink
            href="/store"
            prefetch={false}
            className="inline-flex items-center gap-2 text-[13px] font-medium text-[#E5C29F] transition-colors hover:text-[#F7EFE6]"
          >
            <span>View All Collections</span>
            <ArrowRight size={15} aria-hidden="true" />
          </LocalizedClientLink>
        </div>

        <div className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:pb-0">
          {cards.map((category) => {
            const meta = isRecord(category.metadata) ? category.metadata : {}
            const thumbnailUrl =
              typeof meta.thumbnail_url === "string"
                ? meta.thumbnail_url
                : null
            const subtitle =
              typeof meta.subtitle === "string"
                ? meta.subtitle
                : "Discover the collection."

            return (
              <LocalizedClientLink
                key={category.id}
                href={`/categories/${category.handle}`}
                prefetch={false}
                className="group relative flex aspect-[16/10] w-[82vw] shrink-0 snap-start overflow-hidden rounded-card border border-white/10 bg-[#1E1612] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C29F] md:aspect-[4/3] md:w-auto"
              >
                {thumbnailUrl ? (
                  <StoreMediaImage
                    metadata={getStoreMediaMetadataForUrl(
                      category.metadata,
                      thumbnailUrl
                    )}
                    originalUrl={thumbnailUrl}
                    use="productTile"
                    alt={category.name}
                    className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                ) : null}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0D0907]/90 via-[#0D0907]/25 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 md:p-6">
                  <div className="min-w-0">
                    <h3 className="font-serif text-[22px] font-normal leading-[28px] text-[#F7EFE6]">
                      {category.name}
                    </h3>
                    <p className="mt-1 truncate text-[13px] leading-[18px] text-[#CFC3B8]">
                      {subtitle}
                    </p>
                  </div>
                  <span
                    aria-hidden="true"
                    className="flex size-10 shrink-0 items-center justify-center rounded-pill border border-white/25 bg-white/10 text-[#F7EFE6] backdrop-blur-sm transition-colors group-hover:border-[#E5C29F] group-hover:bg-[#E5C29F] group-hover:text-[#1A120E]"
                  >
                    <ArrowRight size={16} />
                  </span>
                </div>
              </LocalizedClientLink>
            )
          })}
        </div>
      </div>
    </section>
  )
}
