"use client"

import useToggleState from "@lib/hooks/use-toggle-state"
import { ArrowRightMini, XMark } from "@medusajs/icons"
import { HttpTypes } from "@medusajs/types"
import BrandLogo from "@modules/common/components/brand-logo"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Menu } from "lucide-react"
import { Text, clx } from "@modules/common/components/ui"
import CountrySelect from "../country-select"
import LanguageSelect from "../language-select"
import { Locale } from "@lib/data/locales"

const SideMenuItems = [
  { name: "Home", href: "/", testId: "home-link" },
  { name: "Store", href: "/store", testId: "store-link" },
  { name: "Lookbook", href: "/#lookbook-stage", testId: "lookbook-link" },
  { name: "Saved", href: "/saved", testId: "saved-link" },
  { name: "Account", href: "/account", testId: "account-link" },
  { name: "Cart", href: "/cart", testId: "cart-link" },
  { name: "Track Order", href: "/account/orders", testId: "track-order-link" },
] as const

type SideMenuProps = {
  regions: HttpTypes.StoreRegion[] | null
  locales: Locale[] | null
  currentLocale: string | null
}

const SideMenu = ({ regions, locales, currentLocale }: SideMenuProps) => {
  const countryToggleState = useToggleState()
  const languageToggleState = useToggleState()
  const menuToggleState = useToggleState()

  return (
    <div className="h-full">
      <div className="flex h-full items-center">
        <div className="relative flex h-full">
          <button
            aria-expanded={menuToggleState.state}
            aria-controls="side-menu-popup"
            data-testid="nav-menu-button"
            className="relative -ml-2.5 inline-flex h-11 items-center gap-2 rounded-pill px-2.5 text-[#EFE5DA] transition-colors duration-200 hover:bg-white/10 hover:text-[#F7EFE6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C29F]"
            onClick={menuToggleState.toggle}
            type="button"
          >
            <Menu size={18} aria-hidden="true" />
            <span className="hidden text-[13px] font-medium md:inline">
              Menu
            </span>
            <span className="sr-only md:hidden">Open menu</span>
          </button>
        </div>
        {menuToggleState.state && (
          <>
            <div
              className="fixed inset-0 z-[55] bg-black/60 backdrop-blur-sm"
              onClick={menuToggleState.close}
              data-testid="side-menu-backdrop"
            />
            <div
              id="side-menu-popup"
              className="fixed inset-y-0 left-0 z-[60] flex h-dvh w-[min(340px,88vw)] flex-col text-sm text-[#F7EFE6]"
            >
              <div
                data-testid="nav-menu-popup"
                className="flex h-full flex-col justify-between border-r border-white/10 bg-[#140E0C] p-6 pb-24 shadow-2xl sm:pb-6"
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <BrandLogo
                    variant="horizontal"
                    tone="light"
                    className="h-5 w-auto"
                  />
                  <button
                    data-testid="close-menu-button"
                    onClick={menuToggleState.close}
                    aria-label="Close menu"
                    type="button"
                    className="flex size-11 items-center justify-center rounded-pill border border-white/15 bg-white/5 text-[#F7EFE6] transition-colors hover:bg-white/15"
                  >
                    <XMark />
                  </button>
                </div>

                <ul className="my-6 flex flex-1 flex-col items-start justify-start gap-4 overflow-y-auto">
                  {SideMenuItems.map(({ name, href, testId }) => (
                    <li key={name} className="w-full">
                      <LocalizedClientLink
                        href={href}
                        prefetch={false}
                        className="block rounded-tile px-2 py-1.5 font-serif text-[26px] leading-[32px] text-[#F7EFE6] transition-colors hover:bg-white/5 hover:text-[#E5C29F]"
                        onClick={menuToggleState.close}
                        data-testid={testId}
                      >
                        {name}
                      </LocalizedClientLink>
                    </li>
                  ))}
                </ul>

                <div className="flex flex-col gap-y-4 border-t border-white/10 pt-4 text-[#D8CBC0]">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-[#CFC3B8]">
                    <LocalizedClientLink
                      href="/shipping"
                      prefetch={false}
                      onClick={menuToggleState.close}
                      className="transition-colors hover:text-[#F7EFE6]"
                    >
                      Shipping
                    </LocalizedClientLink>
                    <LocalizedClientLink
                      href="/returns"
                      prefetch={false}
                      onClick={menuToggleState.close}
                      className="transition-colors hover:text-[#F7EFE6]"
                    >
                      Returns
                    </LocalizedClientLink>
                    <LocalizedClientLink
                      href="/contact"
                      prefetch={false}
                      onClick={menuToggleState.close}
                      className="transition-colors hover:text-[#F7EFE6]"
                    >
                      Contact
                    </LocalizedClientLink>
                  </div>
                  {!!locales?.length && (
                    <div
                      className="flex items-center justify-between"
                      onMouseEnter={languageToggleState.open}
                      onMouseLeave={languageToggleState.close}
                    >
                      <LanguageSelect
                        toggleState={languageToggleState}
                        locales={locales}
                        currentLocale={currentLocale}
                      />
                      <ArrowRightMini
                        className={clx(
                          "transition-transform duration-150",
                          languageToggleState.state ? "-rotate-90" : ""
                        )}
                      />
                    </div>
                  )}
                  <div
                    className="flex items-center justify-between"
                    onMouseEnter={countryToggleState.open}
                    onMouseLeave={countryToggleState.close}
                  >
                    {regions && (
                      <CountrySelect
                        toggleState={countryToggleState}
                        regions={regions}
                      />
                    )}
                    <ArrowRightMini
                      className={clx(
                        "transition-transform duration-150",
                        countryToggleState.state ? "-rotate-90" : ""
                      )}
                    />
                  </div>
                  <Text className="txt-compact-small text-[#8E7F73]">
                    © {new Date().getFullYear()} Luxe &amp; Lace. All rights
                    reserved.
                  </Text>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export default SideMenu
