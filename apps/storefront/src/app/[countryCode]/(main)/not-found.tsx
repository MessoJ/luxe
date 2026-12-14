import BrandLogo from "@modules/common/components/brand-logo"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { ArrowUpRight } from "lucide-react"
import { Metadata } from "next"

export const metadata: Metadata = {
  title: "404 · Page not found | Luxe & Lace",
  description: "The page you requested could not be found.",
}

export default function NotFound() {
  return (
    <div className="flex min-h-[calc(100dvh-160px)] flex-col items-center justify-center bg-canvas px-4 py-16 text-center text-ink">
      <div className="flex max-w-md flex-col items-center gap-5 rounded-card border border-line bg-surface p-8 shadow-card">
        <BrandLogo variant="stacked" tone="dark" className="h-12 w-auto" />
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted">
            404 · Not found
          </p>
          <h1 className="font-serif text-[32px] leading-[38px] font-normal text-ink">
            Page not found
          </h1>
          <p className="text-[14px] leading-[21px] text-ink-muted">
            The page you tried to open may have moved or is no longer available.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <LocalizedClientLink
            href="/"
            className="inline-flex h-11 items-center justify-center rounded-pill bg-ink px-6 text-[13px] font-medium text-surface transition-opacity hover:opacity-90"
          >
            Back to home
          </LocalizedClientLink>
          <LocalizedClientLink
            href="/store"
            className="inline-flex h-11 items-center justify-center gap-1.5 rounded-pill border border-line bg-canvas px-5 text-[13px] font-medium text-ink transition-colors hover:bg-elevated"
          >
            <span>Browse catalog</span>
            <ArrowUpRight size={15} aria-hidden="true" />
          </LocalizedClientLink>
        </div>
      </div>
    </div>
  )
}
