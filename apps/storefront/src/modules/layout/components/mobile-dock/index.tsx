"use client"

import { usePathname } from "next/navigation"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Heart, Home, Search, UserRound } from "lucide-react"
import { ReactNode } from "react"

const items = [
  { label: "Home", href: "/", Icon: Home },
  { label: "Search", href: "/search", Icon: Search },
] as const

const MobileDock = ({ bagButton }: { bagButton: ReactNode }) => {
  const pathname = usePathname()
  const route = pathname.replace(/^\/[a-z]{2}(?=\/|$)/, "") || "/"

  if (
    route === "/cart" ||
    route.startsWith("/checkout") ||
    route.startsWith("/products/")
  ) {
    return null
  }

  return (
    <nav
      aria-label="Primary navigation"
      className="fixed bottom-[calc(var(--safe-bottom)+12px)] left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 md:hidden"
    >
      <div className="flex h-14 items-center gap-1 rounded-pill border border-line bg-surface/80 p-1.5 shadow-dock backdrop-blur-xl">
        {items.map(({ label, href, Icon }) => {
          const active =
            route === href ||
            (href !== "/" && route.startsWith(`${href}/`))

          return (
            <LocalizedClientLink
              key={label}
              href={href}
              aria-label={label}
              aria-current={active ? "page" : undefined}
              className={`flex h-11 items-center justify-center gap-2 rounded-pill text-ink transition-colors ${
                active
                  ? "bg-surface px-4 shadow-card"
                  : "w-11 hover:bg-surface/70"
              }`}
            >
              <Icon size={20} aria-hidden="true" />
              {active ? (
                <span className="text-[13px] font-medium leading-[18px]">
                  {label}
                </span>
              ) : null}
            </LocalizedClientLink>
          )
        })}
        <LocalizedClientLink
          href="/saved"
          aria-label="Saved"
          aria-current={
            route === "/saved" || route.startsWith("/saved/")
              ? "page"
              : undefined
          }
          className={`flex h-11 items-center justify-center gap-2 rounded-pill text-ink transition-colors ${
            route === "/saved" || route.startsWith("/saved/")
              ? "bg-surface px-4 shadow-card"
              : "w-11 hover:bg-surface/70"
          }`}
        >
          <Heart size={20} aria-hidden="true" />
          {route === "/saved" || route.startsWith("/saved/") ? (
            <span className="text-[13px] font-medium leading-[18px]">
              Saved
            </span>
          ) : null}
        </LocalizedClientLink>
        <LocalizedClientLink
          href="/account"
          aria-label="Profile"
          aria-current={
            route === "/account" || route.startsWith("/account/")
              ? "page"
              : undefined
          }
          className={`flex h-11 items-center justify-center gap-2 rounded-pill text-ink transition-colors ${
            route === "/account" || route.startsWith("/account/")
              ? "bg-surface px-4 shadow-card"
              : "w-11 hover:bg-surface/70"
          }`}
        >
          <UserRound size={20} aria-hidden="true" />
          {route === "/account" || route.startsWith("/account/") ? (
            <span className="text-[13px] font-medium leading-[18px]">
              Profile
            </span>
          ) : null}
        </LocalizedClientLink>
      </div>
      <div className="flex size-14 items-center justify-center rounded-pill border border-line bg-surface shadow-dock">
        {bagButton}
      </div>
    </nav>
  )
}

export default MobileDock
