import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Metadata } from "next"

export const metadata: Metadata = {
  title: "Page not found | Luxe & Lace",
  description: "We couldn't find that checkout page. Return to your bag or browse the store.",
}

export default async function NotFound() {
  return (
    <div className="mx-auto flex min-h-[calc(100vh-120px)] max-w-md flex-col items-center justify-center px-6 text-center">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
        Page unavailable
      </p>
      <h1 className="mt-2 font-serif text-[28px] font-normal leading-8 text-ink">
        Checkout page not found
      </h1>
      <p className="mt-2 text-[14px] leading-5 text-ink-muted">
        Your bag may be empty or this link has expired. Return to your bag or continue shopping.
      </p>
      <LocalizedClientLink
        href="/cart"
        className="mt-6 inline-flex h-11 items-center justify-center rounded-pill bg-ink px-6 text-[13px] font-medium text-surface transition-opacity hover:opacity-90"
      >
        Return to bag
      </LocalizedClientLink>
    </div>
  )
}
