import React from "react"

import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { ArrowUpRight, HelpCircle } from "lucide-react"
import AccountNav from "../components/account-nav"

interface AccountLayoutProps {
  customer: HttpTypes.StoreCustomer | null
  children: React.ReactNode
}

const AccountLayout: React.FC<AccountLayoutProps> = ({
  customer,
  children,
}) => {
  if (!customer) {
    return (
      <div
        className="min-h-[calc(100dvh-120px)] bg-canvas py-10 text-ink sm:py-14"
        data-testid="account-page"
      >
        <div className="content-container flex flex-col items-center">
          {children}
          <div className="mt-8 flex w-full max-w-[460px] items-center justify-between gap-4 rounded-tile border border-line bg-surface px-5 py-4 text-[13px] text-ink-muted">
            <span>Need help with an order?</span>
            <LocalizedClientLink
              href="/contact"
              prefetch={false}
              className="inline-flex shrink-0 items-center gap-1 font-medium text-ink hover:underline"
            >
              <span>Customer Care</span>
              <ArrowUpRight size={14} aria-hidden="true" />
            </LocalizedClientLink>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div
      className="min-h-[calc(100dvh-120px)] bg-canvas py-8 text-ink sm:py-12"
      data-testid="account-page"
    >
      <div className="content-container flex max-w-6xl flex-col gap-6">
        <div className="grid grid-cols-1 gap-6 small:grid-cols-[248px_1fr] small:items-start">
          <aside className="small:sticky small:top-24">
            <AccountNav customer={customer} />
          </aside>
          <main className="min-w-0 rounded-card border border-line bg-surface p-5 shadow-card sm:p-8">
            {children}
          </main>
        </div>

        <div className="flex flex-col justify-between gap-4 rounded-card border border-line bg-surface p-6 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <HelpCircle
              size={20}
              className="mt-0.5 shrink-0 text-ink"
              aria-hidden="true"
            />
            <div>
              <h3 className="font-serif text-[20px] font-normal leading-7 text-ink">
                Need help with an order or fit?
              </h3>
              <p className="mt-0.5 text-[13px] leading-[19px] text-ink-muted">
                Check delivery windows, hygiene return rules, or reach our
                Nairobi care desk.
              </p>
            </div>
          </div>
          <LocalizedClientLink
            href="/contact"
            prefetch={false}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-pill border border-line bg-canvas px-4 text-[13px] font-medium text-ink transition-colors hover:bg-elevated"
          >
            <span>Customer Care</span>
            <ArrowUpRight size={14} aria-hidden="true" />
          </LocalizedClientLink>
        </div>
      </div>
    </div>
  )
}

export default AccountLayout
