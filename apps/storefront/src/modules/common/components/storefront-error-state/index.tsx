"use client"

import BrandLogo from "@modules/common/components/brand-logo"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { ArrowUpRight, LifeBuoy, RotateCcw } from "lucide-react"
import Link from "next/link"

type StorefrontErrorStateProps = {
  eyebrow?: string
  title: string
  description: string
  reassurance?: string
  onRetry?: () => void
  retryLabel?: string
  secondaryHref?: string
  secondaryLabel?: string
  supportHref?: string
  supportLabel?: string
  localizedLinks?: boolean
  digest?: string
}

export default function StorefrontErrorState({
  eyebrow = "Temporary interruption",
  title,
  description,
  reassurance,
  onRetry,
  retryLabel = "Try again",
  secondaryHref = "/",
  secondaryLabel = "Back to home",
  supportHref = "/contact",
  supportLabel = "Contact support",
  localizedLinks = true,
  digest,
}: StorefrontErrorStateProps) {
  const renderLink = (
    href: string,
    className: string,
    children: React.ReactNode,
  ) =>
    localizedLinks ? (
      <LocalizedClientLink href={href} className={className}>
        {children}
      </LocalizedClientLink>
    ) : (
      <Link href={href} className={className}>
        {children}
      </Link>
    )

  return (
    <div
      role="alert"
      className="flex min-h-[calc(100dvh-160px)] flex-col items-center justify-center bg-canvas px-4 py-16 text-center text-ink"
    >
      <div className="flex max-w-md flex-col items-center gap-5 rounded-card border border-line bg-surface p-8 shadow-card">
        <BrandLogo variant="stacked" tone="dark" className="h-12 w-auto" />
        <div className="space-y-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted">
            {eyebrow}
          </p>
          <h1 className="font-serif text-[30px] leading-[36px] font-normal text-ink">
            {title}
          </h1>
          <p className="text-[14px] leading-[21px] text-ink-muted">
            {description}
          </p>
          {reassurance ? (
            <p className="rounded-tile border border-line bg-canvas px-3.5 py-2 text-[13px] leading-[19px] text-ink">
              {reassurance}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          {onRetry ? (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-pill bg-ink px-6 text-[13px] font-medium text-surface transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>{retryLabel}</span>
            </button>
          ) : null}

          {renderLink(
            secondaryHref,
            "inline-flex h-11 items-center justify-center gap-1.5 rounded-pill border border-line bg-canvas px-5 text-[13px] font-medium text-ink transition-colors hover:bg-elevated",
            <>
              <span>{secondaryLabel}</span>
              <ArrowUpRight size={15} aria-hidden="true" />
            </>,
          )}
        </div>

        <div className="flex flex-col items-center gap-1.5 pt-1 text-[12px] text-ink-muted">
          {renderLink(
            supportHref,
            "inline-flex items-center gap-1.5 underline decoration-line-strong underline-offset-4 transition-colors hover:text-ink",
            <>
              <LifeBuoy size={13} aria-hidden="true" />
              <span>{supportLabel}</span>
            </>,
          )}
          {digest ? (
            <p className="text-[11px] text-ink-muted/75">
              Reference: {digest}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  )
}
