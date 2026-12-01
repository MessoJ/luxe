import { Suspense } from "react"

import { listLocales } from "@lib/data/locales"
import { getLocale } from "@lib/data/locale-actions"
import { listRegions } from "@lib/data/regions"
import { StoreRegion } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import CartButton from "@modules/layout/components/cart-button"
import MobileDock from "@modules/layout/components/mobile-dock"
import SideMenu from "@modules/layout/components/side-menu"
import { Heart } from "lucide-react"
import { Search as SearchIcon } from "lucide-react"

export default async function Nav() {
  const [regions, locales, currentLocale] = await Promise.all([
    listRegions().then((regions: StoreRegion[]) => regions),
    listLocales(),
    getLocale(),
  ])

  return (
    <>
      <div className="sticky top-0 inset-x-0 z-50 group">
        <header className="relative mx-auto h-16 border-b border-line bg-surface/95 backdrop-blur duration-200">
          <nav className="content-container hidden h-full w-full items-center justify-between text-small-regular text-ink-muted md:flex">
            <div className="flex h-full flex-1 basis-0 items-center gap-8">
              <LocalizedClientLink
                href="/"
                className="text-[17px] leading-[22px] font-semibold text-ink"
                data-testid="nav-store-link"
              >
                Luxe & Lace
              </LocalizedClientLink>
              <LocalizedClientLink
                href="/store"
                className="hover:text-ink"
                data-testid="nav-shop-link"
              >
                Shop
              </LocalizedClientLink>
            </div>

            <div className="flex h-full flex-1 basis-0 items-center justify-end gap-x-6">
              <div className="h-full">
                <SideMenu
                  regions={regions}
                  locales={locales}
                  currentLocale={currentLocale}
                />
              </div>
              <LocalizedClientLink
                href="/search"
                aria-label="Search"
                className="flex size-11 items-center justify-center rounded-pill text-ink hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-ink"
              >
                <SearchIcon size={20} aria-hidden="true" />
              </LocalizedClientLink>
              <LocalizedClientLink
                href="/saved"
                aria-label="Saved"
                className="flex size-11 items-center justify-center rounded-pill text-ink hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-ink"
              >
                <Heart size={20} aria-hidden="true" />
              </LocalizedClientLink>
              <div className="flex h-full items-center">
                <LocalizedClientLink
                  className="hover:text-ink"
                  href="/account"
                  data-testid="nav-account-link"
                >
                  Account
                </LocalizedClientLink>
              </div>
              <Suspense
                fallback={
                  <LocalizedClientLink
                    className="flex gap-2 text-ink hover:text-ink-muted"
                    href="/cart"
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

          <nav className="content-container flex h-full items-center justify-between text-[13px] leading-[18px] text-ink md:hidden">
            <div className="h-full">
              <SideMenu regions={regions} locales={locales} currentLocale={currentLocale} />
            </div>
            <LocalizedClientLink
              href="/"
              className="text-[17px] leading-[22px] font-semibold text-ink"
            >
              Luxe & Lace
            </LocalizedClientLink>
            <span className="w-10" aria-hidden="true" />
          </nav>
        </header>
      </div>
      <MobileDock
        bagButton={
          <Suspense
            fallback={
              <LocalizedClientLink
                href="/cart"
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
