"use client"

import { usePathname } from "next/navigation"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Heart, Home, Search, Store, UserRound } from "lucide-react"
import { ReactNode } from "react"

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

  const isActive = (href: string) =>
    route === href || (href !== "/" && route.startsWith(`${href}/`))

  return (
    <nav
      aria-label="Primary navigation"
      className="fixed bottom-[calc(var(--safe-bottom)+12px)] left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 md:hidden"
    >
      <div className="flex h-14 items-center gap-1 rounded-pill border border-line bg-surface/85 p-1.5 shadow-dock backdrop-blur-xl">
        <LocalizedClientLink
          href="/"
          prefetch={false}
          aria-label="Home"
          aria-current={isActive("/") ? "page" : undefined}
          className={`flex h-11 items-center justify-center gap-1.5 rounded-pill text-ink transition-colors ${
            isActive("/") ? "bg-surface px-3.5 shadow-card" : "w-10 hover:bg-surface/70"
          }`}
        >
          <Home size={19} aria-hidden="true" />
          {isActive("/") ? (
            <span className="text-[12px] font-medium leading-[16px]">Home</span>
          ) : null}
        </LocalizedClientLink>

        <LocalizedClientLink
          href="/search"
          prefetch={false}
          aria-label="Search"
          aria-current={isActive("/search") ? "page" : undefined}
          className={`flex h-11 items-center justify-center gap-1.5 rounded-pill text-ink transition-colors ${
            isActive("/search")
              ? "bg-surface px-3.5 shadow-card"
              : "w-10 hover:bg-surface/70"
          }`}
        >
          <Search size={19} aria-hidden="true" />
          {isActive("/search") ? (
            <span className="text-[12px] font-medium leading-[16px]">
              Search
            </span>
          ) : null}
        </LocalizedClientLink>

        <LocalizedClientLink
          href="/store"
          prefetch={false}
          aria-label="Store"
          aria-current={isActive("/store") ? "page" : undefined}
          className={`flex h-11 items-center justify-center gap-1.5 rounded-pill transition-transform active:scale-95 ${
            isActive("/store")
              ? "bg-ink px-3.5 text-ink-inverse shadow-card"
              : "w-11 bg-[#140E0C] text-[#E5C29F] shadow-card hover:bg-[#231915]"
          }`}
        >
          <Store size={19} aria-hidden="true" />
          {isActive("/store") ? (
            <span className="text-[12px] font-medium leading-[16px]">
              Store
            </span>
          ) : null}
        </LocalizedClientLink>

        <LocalizedClientLink
          href="/saved"
          prefetch={false}
          aria-label="Saved"
          aria-current={isActive("/saved") ? "page" : undefined}
          className={`flex h-11 items-center justify-center gap-1.5 rounded-pill text-ink transition-colors ${
            isActive("/saved")
              ? "bg-surface px-3.5 shadow-card"
              : "w-10 hover:bg-surface/70"
          }`}
        >
          <Heart size={19} aria-hidden="true" />
          {isActive("/saved") ? (
            <span className="text-[12px] font-medium leading-[16px]">
              Saved
            </span>
          ) : null}
        </LocalizedClientLink>

        <LocalizedClientLink
          href="/account"
          prefetch={false}
          aria-label="Profile"
          aria-current={isActive("/account") ? "page" : undefined}
          className={`flex h-11 items-center justify-center gap-1.5 rounded-pill text-ink transition-colors ${
            isActive("/account")
              ? "bg-surface px-3.5 shadow-card"
              : "w-10 hover:bg-surface/70"
          }`}
        >
          <UserRound size={19} aria-hidden="true" />
          {isActive("/account") ? (
            <span className="text-[12px] font-medium leading-[16px]">
              Profile
            </span>
          ) : null}
        </LocalizedClientLink>
      </div>
      <div className="flex size-14 shrink-0 items-center justify-center rounded-pill border border-line bg-surface shadow-dock">
        {bagButton}
      </div>
    </nav>
  )
}

export default MobileDock
