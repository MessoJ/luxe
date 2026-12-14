import type { StoreContentBlock } from "@lib/data/content-blocks"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { ArrowRight } from "lucide-react"

export default function PromoBannersSection({
  banners,
}: {
  banners: StoreContentBlock[]
}) {
  if (!banners.length) {
    return null
  }

  return (
    <section
      aria-label="Featured promotions"
      data-testid="scheduled-promo-banners"
      className="border-t border-white/10 bg-[#140E0C] px-4 py-8 text-[#F7EFE6] md:px-10 md:py-10"
    >
      <div className="mx-auto grid max-w-[1280px] grid-cols-1 gap-4 md:grid-cols-2">
        {banners.map((banner) => (
          <article
            key={banner.id}
            data-testid="promo-banner-card"
            data-banner-id={banner.id}
            className="flex flex-col justify-between gap-4 rounded-card border border-[#E5C29F]/25 bg-gradient-to-br from-[#231814] to-[#17110E] p-6 shadow-card"
          >
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#D9B89A]">
                Featured offer
              </p>
              <h2 className="mt-1.5 font-serif text-[24px] font-normal leading-[30px] text-[#F7EFE6]">
                {banner.title}
              </h2>
              <p className="mt-1.5 text-[14px] leading-[21px] text-[#CFC3B8]">
                {banner.body}
              </p>
            </div>
            {banner.link_target ? (
              <div>
                <LocalizedClientLink
                  href={banner.link_target}
                  className="inline-flex min-h-10 items-center gap-2 rounded-pill bg-[#E5C29F] px-5 text-[13px] font-medium text-[#1A120E] transition-colors hover:bg-[#F0D3B5]"
                >
                  <span>{banner.cta_label || "Shop offer"}</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </LocalizedClientLink>
              </div>
            ) : null}
          </article>
        ))}
      </div>
    </section>
  )
}
