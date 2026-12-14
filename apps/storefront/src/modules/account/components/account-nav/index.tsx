"use client"

import { signout } from "@lib/data/customer"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { clx } from "@modules/common/components/ui"
import {
  ChevronLeft,
  Heart,
  LayoutGrid,
  LogOut,
  MapPin,
  Package,
  User,
} from "lucide-react"
import { useParams, usePathname } from "next/navigation"

const AccountNav = ({
  customer,
}: {
  customer: HttpTypes.StoreCustomer | null
}) => {
  const route = usePathname()
  const { countryCode } = useParams() as { countryCode: string }

  const handleLogout = async () => {
    await signout(countryCode)
  }

  const relativeRoute = route?.split(`/${countryCode}`)[1] || "/account"
  const isRootAccount = relativeRoute === "/account"
  const displayName =
    customer?.first_name?.trim() || customer?.email?.split("@")[0] || "Member"

  return (
    <div>
      {/* Mobile / small screen account bar */}
      <div className="small:hidden" data-testid="mobile-account-nav">
        <div className="rounded-card border border-line bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              {!isRootAccount ? (
                <LocalizedClientLink
                  href="/account"
                  className="inline-flex items-center gap-1 text-[13px] font-medium text-ink-muted hover:text-ink"
                  data-testid="account-main-link"
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                  <span>Overview</span>
                </LocalizedClientLink>
              ) : (
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                  My Account
                </p>
              )}
              <p className="truncate font-serif text-[20px] leading-7 text-ink">
                Hello, {displayName}
              </p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              data-testid="logout-button"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-pill border border-line bg-canvas px-3 text-[12px] font-medium text-ink transition-colors hover:bg-elevated"
            >
              <LogOut size={14} aria-hidden="true" />
              <span>Log out</span>
            </button>
          </div>

          <nav
            aria-label="Account sections"
            className="mt-3 flex items-center gap-2 overflow-x-auto pb-1"
          >
            <MobilePillLink
              href="/account"
              active={relativeRoute === "/account"}
              data-testid="overview-link"
              icon={<LayoutGrid size={14} aria-hidden="true" />}
            >
              Overview
            </MobilePillLink>
            <MobilePillLink
              href="/account/profile"
              active={relativeRoute === "/account/profile"}
              data-testid="profile-link"
              icon={<User size={14} aria-hidden="true" />}
            >
              Profile
            </MobilePillLink>
            <MobilePillLink
              href="/account/addresses"
              active={relativeRoute === "/account/addresses"}
              data-testid="addresses-link"
              icon={<MapPin size={14} aria-hidden="true" />}
            >
              Addresses
            </MobilePillLink>
            <MobilePillLink
              href="/account/orders"
              active={relativeRoute.startsWith("/account/orders")}
              data-testid="orders-link"
              icon={<Package size={14} aria-hidden="true" />}
            >
              Orders
            </MobilePillLink>
            <MobilePillLink
              href="/saved"
              active={false}
              icon={<Heart size={14} aria-hidden="true" />}
            >
              Saved
            </MobilePillLink>
          </nav>
        </div>
      </div>

      {/* Desktop sidebar card */}
      <div
        className="hidden small:block rounded-card border border-line bg-surface p-5 shadow-card"
        data-testid="account-nav"
      >
        <div className="border-b border-line pb-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
            Member account
          </p>
          <p className="mt-1 truncate font-serif text-[22px] font-normal leading-7 text-ink">
            Hello, {displayName}
          </p>
          {customer?.email ? (
            <p className="mt-0.5 truncate text-[12px] text-ink-muted">
              {customer.email}
            </p>
          ) : null}
        </div>

        <nav aria-label="Account sidebar" className="mt-4">
          <ul className="flex flex-col gap-1">
            <li>
              <AccountNavLink
                href="/account"
                active={relativeRoute === "/account"}
                data-testid="overview-link"
                icon={<LayoutGrid size={16} aria-hidden="true" />}
              >
                Overview
              </AccountNavLink>
            </li>
            <li>
              <AccountNavLink
                href="/account/profile"
                active={relativeRoute === "/account/profile"}
                data-testid="profile-link"
                icon={<User size={16} aria-hidden="true" />}
              >
                Profile
              </AccountNavLink>
            </li>
            <li>
              <AccountNavLink
                href="/account/addresses"
                active={relativeRoute === "/account/addresses"}
                data-testid="addresses-link"
                icon={<MapPin size={16} aria-hidden="true" />}
              >
                Addresses
              </AccountNavLink>
            </li>
            <li>
              <AccountNavLink
                href="/account/orders"
                active={relativeRoute.startsWith("/account/orders")}
                data-testid="orders-link"
                icon={<Package size={16} aria-hidden="true" />}
              >
                Orders
              </AccountNavLink>
            </li>
            <li>
              <AccountNavLink
                href="/saved"
                active={false}
                icon={<Heart size={16} aria-hidden="true" />}
              >
                Saved items
              </AccountNavLink>
            </li>
          </ul>
        </nav>

        <div className="mt-4 border-t border-line pt-4">
          <button
            type="button"
            onClick={handleLogout}
            data-testid="logout-button"
            className="flex w-full items-center gap-2.5 rounded-tile px-3 py-2 text-left text-[13px] font-medium text-ink-muted transition-colors hover:bg-canvas hover:text-ink"
          >
            <LogOut size={16} aria-hidden="true" />
            <span>Log out</span>
          </button>
        </div>
      </div>
    </div>
  )
}

const AccountNavLink = ({
  href,
  active,
  children,
  icon,
  "data-testid": dataTestId,
}: {
  href: string
  active: boolean
  children: React.ReactNode
  icon: React.ReactNode
  "data-testid"?: string
}) => (
  <LocalizedClientLink
    href={href}
    prefetch={false}
    data-testid={dataTestId}
    className={clx(
      "flex items-center gap-2.5 rounded-tile px-3 py-2.5 text-[13px] transition-colors",
      active
        ? "bg-ink font-medium text-surface"
        : "text-ink-muted hover:bg-canvas hover:text-ink"
    )}
  >
    {icon}
    <span>{children}</span>
  </LocalizedClientLink>
)

const MobilePillLink = ({
  href,
  active,
  children,
  icon,
  "data-testid": dataTestId,
}: {
  href: string
  active: boolean
  children: React.ReactNode
  icon: React.ReactNode
  "data-testid"?: string
}) => (
  <LocalizedClientLink
    href={href}
    prefetch={false}
    data-testid={dataTestId}
    className={clx(
      "inline-flex shrink-0 items-center gap-1.5 rounded-pill border px-3.5 py-1.5 text-[12px] font-medium transition-colors",
      active
        ? "border-ink bg-ink text-surface"
        : "border-line bg-canvas text-ink hover:bg-elevated"
    )}
  >
    {icon}
    <span>{children}</span>
  </LocalizedClientLink>
)

export default AccountNav
