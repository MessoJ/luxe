import { Suspense } from "react"

import { getActiveContentBlocks } from "@lib/data/content-blocks"
import { listLocales } from "@lib/data/locales"
import { getLocale } from "@lib/data/locale-actions"
import { listRegions } from "@lib/data/regions"
import { getStoreShippingPolicy } from "@lib/data/shipping-policy"
import { StoreRegion } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import CartButton from "@modules/layout/components/cart-button"
import MobileDock from "@modules/layout/components/mobile-dock"
import SideMenu from "@modules/layout/components/side-menu"
import { Heart, MapPin, Search as SearchIcon, Truck, User } from "lucide-react"
import BrandLogo from "@modules/common/components/brand-logo"

export default async function Nav() {
  const [regions, locales, currentLocale, shippingPolicy, announcements] =
    await Promise.all([
      listRegions().then((regions: StoreRegion[]) => regions),
      listLocales(),
      getLocale(),
      getStoreShippingPolicy().catch(() => null),
      getActiveContentBlocks("announcement_bar"),
    ])

  const activeAnnouncement = announcements[0]
  const freeDeliveryThreshold =
    shippingPolicy?.free_standard_delivery_threshold_kes ?? 5000
  const formattedThreshold = `KSh ${freeDeliveryThreshold.toLocaleString("en-KE")}`
  const announcementText =
    activeAnnouncement?.body ??
    `Free delivery on orders over ${formattedThreshold}`

  return (
    <>
      <div className="sticky top-0 inset-x-0 z-50 group">
        <div className="border-b border-white/10 bg-[#0F0A08] text-[#D8CBC0]">
          <div className="content-container flex min-h-9 items-center justify-between gap-4 py-1.5 text-[11px] leading-[14px] tracking-[0.02em]">
            <span
              data-testid="announcement-bar"
              className="inline-flex items-center gap-1.5"
            >
              <Truck
                size={13}
                aria-hidden="true"
                className="shrink-0 text-[#E5C29F]"
              />
              {activeAnnouncement?.link_target ? (
                <LocalizedClientLink
                  href={activeAnnouncement.link_target}
                  className="transition-colors hover:text-[#E5C29F]"
                >
                  {announcementText}
                </LocalizedClientLink>
              ) : (
                <span>{announcementText}</span>
              )}
            </span>
            <span className="hidden items-center gap-3 text-[#B6A79A] md:inline-flex">
              <span>Discreet packaging</span>
              <span aria-hidden="true" className="text-white/20">
                |
              </span>
              <span>Easy returns</span>
            </span>
            <LocalizedClientLink
              href="/account/orders"
              prefetch={false}
              className="inline-flex shrink-0 items-center gap-1.5 text-[#EFE5DA] transition-colors hover:text-[#E5C29F]"
            >
              <MapPin
                size={13}
                aria-hidden="true"
                className="shrink-0 text-[#E5C29F]"
              />
              <span>Track Order</span>
            </LocalizedClientLink>
          </div>
        </div>
        <header className="relative mx-auto h-16 border-b border-white/10 bg-[#140E0C]/95 text-[#F7EFE6] backdrop-blur-md duration-200">
          <nav className="content-container hidden h-full w-full items-center justify-between text-[13px] leading-[18px] text-[#D8CBC0] md:flex">
            <div className="flex h-full flex-1 basis-0 items-center gap-1 lg:gap-2">
              <div className="h-full">
                <SideMenu
                  regions={regions}
                  locales={locales}
                  currentLocale={currentLocale}
                />
              </div>
              <span
                aria-hidden="true"
                className="mx-1 h-4 w-px bg-white/15"
              />
              <LocalizedClientLink
                href="/store"
                prefetch={false}
                className="whitespace-nowrap rounded-pill px-3 py-1.5 transition-colors hover:bg-white/[0.08] hover:text-[#F7EFE6]"
                data-testid="nav-shop-link"
              >
                Shop
              </LocalizedClientLink>
              <LocalizedClientLink
                href="/store?sortBy=created_at"
                prefetch={false}
                className="whitespace-nowrap rounded-pill px-3 py-1.5 transition-colors hover:bg-white/[0.08] hover:text-[#F7EFE6]"
              >
                New Arrivals
              </LocalizedClientLink>
              <LocalizedClientLink
                href="/#lookbook-stage"
                prefetch={false}
                className="whitespace-nowrap rounded-pill px-3 py-1.5 transition-colors hover:bg-white/[0.08] hover:text-[#F7EFE6]"
              >
                Lookbook
              </LocalizedClientLink>
            </div>

            <LocalizedClientLink
              href="/"
              prefetch={false}
              aria-label="Luxe & Lace home"
              className="flex shrink-0 items-center justify-center py-1 transition-opacity hover:opacity-85"
              data-testid="nav-store-link"
            >
              <BrandLogo
                variant="horizontal"
                tone="light"
                priority
                className="h-[22px] w-auto lg:h-[25px]"
              />
            </LocalizedClientLink>

            <div className="flex h-full flex-1 basis-0 items-center justify-end gap-x-1.5 lg:gap-x-2.5">
              <LocalizedClientLink
                href="/search"
                prefetch={false}
                aria-label="Search"
                className="flex size-10 items-center justify-center rounded-pill text-[#EFE5DA] transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#E5C29F]"
              >
                <SearchIcon size={18} aria-hidden="true" />
              </LocalizedClientLink>
              <LocalizedClientLink
                href="/saved"
                prefetch={false}
                aria-label="Saved"
                className="flex size-10 items-center justify-center rounded-pill text-[#EFE5DA] transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#E5C29F]"
              >
                <Heart size={18} aria-hidden="true" />
              </LocalizedClientLink>
              <div className="flex h-full items-center">
                <LocalizedClientLink
                  className="inline-flex h-10 items-center gap-1.5 rounded-pill px-3 text-[#EFE5DA] transition-colors hover:bg-white/10 hover:text-[#F7EFE6] focus-visible:outline-2 focus-visible:outline-[#E5C29F]"
                  href="/account"
                  prefetch={false}
                  data-testid="nav-account-link"
                >
                  <User size={16} aria-hidden="true" />
                  <span>Account</span>
                </LocalizedClientLink>
              </div>
              <Suspense
                fallback={
                  <LocalizedClientLink
                    className="flex gap-2 text-[#EFE5DA] hover:text-[#F7EFE6]"
                    href="/cart"
                    prefetch={false}
                    data-testid="nav-cart-link"
                  >
                    Bag
                  </LocalizedClientLink>
                }
              >
                <CartButton />
              </Suspense>
            </div>
          </nav>

          <nav className="content-container flex h-full items-center justify-between text-[13px] leading-[18px] text-[#F7EFE6] md:hidden">
            <div className="flex h-full flex-1 basis-0 items-center">
              <SideMenu
                regions={regions}
                locales={locales}
                currentLocale={currentLocale}
              />
            </div>
            <LocalizedClientLink
              href="/"
              prefetch={false}
              aria-label="Luxe & Lace home"
              className="flex shrink-0 items-center justify-center py-1 transition-opacity hover:opacity-85"
            >
              <BrandLogo
                variant="horizontal"
                tone="light"
                priority
                className="h-[18px] w-auto"
              />
            </LocalizedClientLink>
            <div className="flex h-full flex-1 basis-0 items-center justify-end">
              <LocalizedClientLink
                href="/search"
                prefetch={false}
                aria-label="Search"
                className="flex size-11 items-center justify-center rounded-pill text-[#EFE5DA] transition-colors hover:bg-white/10"
              >
                <SearchIcon size={18} aria-hidden="true" />
              </LocalizedClientLink>
            </div>
          </nav>
        </header>
      </div>
      <MobileDock
        bagButton={
          <Suspense
            fallback={
              <LocalizedClientLink
                href="/cart"
                prefetch={false}
                aria-label="Bag"
                className="flex h-full w-full items-center justify-center rounded-pill text-ink"
              >
                Bag
              </LocalizedClientLink>
            }
          >
            <CartButton variant="dock" />
          </Suspense>
        }
      />
    </>
  )
}
