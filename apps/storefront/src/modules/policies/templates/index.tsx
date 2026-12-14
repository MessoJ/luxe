import { Text } from "@modules/common/components/ui"
import { convertToLocale } from "@lib/util/money"
import { StorePolicies } from "@lib/util/store-policies"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import React from "react"

export type PolicyNavHref =
  | "/shipping"
  | "/returns"
  | "/privacy"
  | "/terms"
  | "/contact"

const POLICY_NAV_LINKS: { href: PolicyNavHref; label: string }[] = [
  { href: "/shipping", label: "Shipping" },
  { href: "/returns", label: "Returns" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/contact", label: "Contact" },
]

export const formatShippingRate = (amount: number, currencyCode: string) =>
  currencyCode
    ? convertToLocale({ amount, currency_code: currencyCode })
    : amount.toString()

export function PolicyPage({
  title,
  eyebrow = "Customer Care",
  subtitle,
  currentPath,
  children,
}: {
  title: string
  eyebrow?: string
  subtitle?: string
  currentPath?: PolicyNavHref
  children: React.ReactNode
}) {
  return (
    <div
      className="min-h-[70vh] bg-canvas py-10 text-ink sm:py-14"
      data-testid="policy-page"
    >
      <div className="content-container max-w-4xl">
        <nav
          aria-label="Breadcrumb"
          className="mb-4 flex items-center gap-2 text-[12px] text-ink-muted"
        >
          <LocalizedClientLink
            href="/"
            prefetch={false}
            className="transition-colors hover:text-ink"
          >
            Home
          </LocalizedClientLink>
          <span aria-hidden="true">/</span>
          <span className="text-ink">{title}</span>
        </nav>

        <header className="mb-6 space-y-2 sm:mb-8">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted">
            {eyebrow}
          </p>
          <h1 className="font-serif text-[32px] font-normal leading-[38px] text-ink sm:text-[40px] sm:leading-[46px]">
            {title}
          </h1>
          {subtitle ? (
            <p className="max-w-2xl text-[15px] leading-[22px] text-ink-muted">
              {subtitle}
            </p>
          ) : null}
        </header>

        <div className="rounded-card border border-line bg-surface p-6 shadow-card sm:p-8">
          <div className="space-y-6 text-[14px] leading-[22px] text-ink-muted">
            {children}
          </div>
        </div>

        <aside
          aria-label="Related store guides"
          className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-tile border border-line bg-surface px-5 py-4"
        >
          <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Store guides
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {POLICY_NAV_LINKS.map((link) => {
              const isCurrent = currentPath === link.href
              return (
                <LocalizedClientLink
                  key={link.href}
                  href={link.href}
                  prefetch={false}
                  aria-current={isCurrent ? "page" : undefined}
                  className={
                    isCurrent
                      ? "rounded-pill bg-ink px-3.5 py-1.5 text-[12px] font-medium text-surface"
                      : "rounded-pill border border-line bg-canvas px-3.5 py-1.5 text-[12px] font-medium text-ink transition-colors hover:bg-elevated"
                  }
                >
                  {link.label}
                </LocalizedClientLink>
              )
            })}
          </div>
        </aside>
      </div>
    </div>
  )
}

export function PoliciesUnavailable() {
  return (
    <Text className="text-ink-muted">
      Regional rate details are currently being updated. Standard delivery
      options and costs appear cleanly at checkout.
    </Text>
  )
}

export function ShippingSummary({
  policies,
  currencyCode,
}: {
  policies: StorePolicies
  currencyCode: string
}) {
  return (
    <dl className="grid grid-cols-1 gap-4 rounded-tile border border-line bg-canvas p-4 sm:grid-cols-3">
      <div>
        <dt className="text-[12px] text-ink-muted">Standard rate</dt>
        <dd className="mt-0.5 text-[14px] font-semibold text-ink">
          {formatShippingRate(policies.shippingRate, currencyCode)}
        </dd>
      </div>
      <div>
        <dt className="text-[12px] text-ink-muted">Handling time</dt>
        <dd className="mt-0.5 text-[14px] font-semibold text-ink">
          {policies.handlingDays.min}–{policies.handlingDays.max} business days
        </dd>
      </div>
      <div>
        <dt className="text-[12px] text-ink-muted">Transit time</dt>
        <dd className="mt-0.5 text-[14px] font-semibold text-ink">
          {policies.transitDays.min}–{policies.transitDays.max} business days
        </dd>
      </div>
    </dl>
  )
}

export function PublicationNotice({ detail }: { detail: string }) {
  return (
    <p className="text-[14px] leading-[22px] text-ink-muted">{detail}</p>
  )
}
