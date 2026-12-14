import { listCategories } from "@lib/data/categories"
import { listCollections } from "@lib/data/collections"
import { Text } from "@modules/common/components/ui"
import BrandLogo from "@modules/common/components/brand-logo"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import CookiePreferencesTrigger from "@modules/marketing/components/cookie-preferences-trigger"

const approvedCategoryHandles = new Set([
  "panties",
  "bras",
  "lingerie",
  "sleepwear",
  "essentials",
  "period-care-packages",
  "other-packages",
])

export default async function Footer() {
  const [{ collections }, productCategories] = await Promise.all([
    listCollections({ fields: "id,handle,title" }),
    listCategories({
      fields:
        "id,name,handle,parent_category_id,category_children.id,category_children.name,category_children.handle",
    }),
  ])
  const footerCategories = (productCategories ?? []).filter(
    (category) =>
      !category.parent_category_id &&
      approvedCategoryHandles.has(category.handle),
  )

  return (
    <footer className="w-full overflow-x-clip border-t border-white/10 bg-[#0D0907] text-[#F7EFE6]">
      <div className="content-container flex w-full flex-col">
        <div className="flex flex-col gap-5 border-b border-white/10 py-10 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-2">
            <LocalizedClientLink
              href="/"
              prefetch={false}
              aria-label="Luxe & Lace home"
              className="w-fit transition-opacity hover:opacity-85"
            >
              <BrandLogo
                variant="stacked"
                tone="light"
                className="h-12 w-auto sm:h-14"
              />
            </LocalizedClientLink>
            <p className="max-w-sm text-[13px] leading-[19px] text-[#B6A79A]">
              Thoughtful innerwear, seamless silhouettes, and discreet Kenya-wide
              delivery.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {["M-Pesa", "Visa & Mastercard", "Discreet parcels"].map((badge) => (
              <span
                key={badge}
                className="rounded-pill border border-white/12 bg-white/[0.04] px-3 py-1 text-[11px] font-medium leading-4 text-[#CFC3B8]"
              >
                {badge}
              </span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-8 gap-y-8 py-10 text-[13px] sm:grid-cols-3 md:py-12">
          {footerCategories.length > 0 && (
            <div className="flex min-w-0 flex-col gap-y-3">
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D9B89A]">
                Categories
              </span>
              <ul
                className="grid grid-cols-1 gap-1.5"
                data-testid="footer-categories"
              >
                {footerCategories.map((c) => (
                  <li className="min-w-0 text-[#CFC3B8]" key={c.id}>
                    <LocalizedClientLink
                      className="inline-block py-1 transition-colors hover:text-[#F7EFE6]"
                      href={`/categories/${c.handle}`}
                      data-testid="category-link"
                    >
                      {c.name}
                    </LocalizedClientLink>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {collections && collections.length > 0 && (
            <div className="flex min-w-0 flex-col gap-y-3">
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D9B89A]">
                Collections
              </span>
              <ul className="grid grid-cols-1 gap-1.5 text-[#CFC3B8]">
                {collections.slice(0, 6).map((c) => (
                  <li className="min-w-0" key={c.id}>
                    <LocalizedClientLink
                      className="inline-block py-1 transition-colors hover:text-[#F7EFE6]"
                      href={`/collections/${c.handle}`}
                    >
                      {c.title}
                    </LocalizedClientLink>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="col-span-2 flex min-w-0 flex-col gap-y-3 sm:col-span-1">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D9B89A]">
              Customer service
            </span>
            <ul className="grid grid-cols-2 gap-x-8 gap-y-1.5 text-[#CFC3B8] sm:grid-cols-1">
              <li>
                <LocalizedClientLink
                  className="inline-block py-1 transition-colors hover:text-[#F7EFE6]"
                  href="/shipping"
                >
                  Shipping information
                </LocalizedClientLink>
              </li>
              <li>
                <LocalizedClientLink
                  className="inline-block py-1 transition-colors hover:text-[#F7EFE6]"
                  href="/returns"
                >
                  Return policy
                </LocalizedClientLink>
              </li>
              <li>
                <LocalizedClientLink
                  className="inline-block py-1 transition-colors hover:text-[#F7EFE6]"
                  href="/terms"
                >
                  Terms of service
                </LocalizedClientLink>
              </li>
              <li>
                <LocalizedClientLink
                  className="inline-block py-1 transition-colors hover:text-[#F7EFE6]"
                  href="/privacy"
                >
                  Privacy policy
                </LocalizedClientLink>
              </li>
              <li>
                <LocalizedClientLink
                  className="inline-block py-1 transition-colors hover:text-[#F7EFE6]"
                  href="/contact"
                >
                  Contact
                </LocalizedClientLink>
              </li>
              <li>
                <LocalizedClientLink
                  className="inline-block py-1 transition-colors hover:text-[#F7EFE6]"
                  href="/search"
                >
                  Search
                </LocalizedClientLink>
              </li>
              <li className="py-1">
                <CookiePreferencesTrigger />
              </li>
            </ul>
          </div>
        </div>

        <div className="flex w-full flex-col gap-2 border-t border-white/10 pb-28 pt-6 text-[#8E7F73] sm:flex-row sm:items-center sm:justify-between md:pb-8">
          <Text className="txt-compact-small">
            © {new Date().getFullYear()} Luxe &amp; Lace. All rights reserved.
          </Text>
          <Text className="txt-compact-small text-[#8E7F73]">
            Nairobi · Kenya-wide discreet delivery
          </Text>
        </div>
      </div>
    </footer>
  )
}
