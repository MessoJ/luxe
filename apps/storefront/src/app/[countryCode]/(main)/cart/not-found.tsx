import { Metadata } from "next"

import LocalizedClientLink from "@modules/common/components/localized-client-link"

export const metadata: Metadata = {
  title: "Bag not found | Luxe & Lace",
  description: "We couldn't find that shopping bag. Start a fresh bag or browse our latest pieces.",
}

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[calc(100vh-120px)] max-w-md flex-col items-center justify-center px-6 text-center">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
        Bag unavailable
      </p>
      <h1 className="mt-2 font-serif text-[28px] font-normal leading-8 text-ink">
        This bag couldn&apos;t be found
      </h1>
      <p className="mt-2 text-[14px] leading-5 text-ink-muted">
        Your session may have expired or that bag was already checked out. You
        can start fresh in the store anytime.
      </p>
      <LocalizedClientLink
        href="/store"
        className="mt-6 inline-flex h-11 items-center justify-center rounded-pill bg-ink px-6 text-[13px] font-medium text-surface transition-opacity hover:opacity-90"
      >
        Browse store
      </LocalizedClientLink>
    </div>
  )
}
