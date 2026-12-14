"use client"

import { convertToLocale } from "@lib/util/money"
import { clx } from "@modules/common/components/ui"
import { ChevronDown, ShoppingBag } from "lucide-react"
import React, { useState } from "react"

export default function MobileSummaryAccordion({
  itemCount,
  total,
  currencyCode,
  children,
}: {
  itemCount: number
  total: number
  currencyCode: string
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(false)
  const formattedTotal = convertToLocale({
    amount: total,
    currency_code: currencyCode,
  })
  const countLabel = itemCount === 1 ? "1 item" : `${itemCount} items`

  return (
    <div className="rounded-card border border-line bg-surface shadow-card">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="checkout-summary-content"
        onClick={() => setOpen((prev) => !prev)}
        className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink small:hidden"
        data-testid="mobile-order-summary-toggle"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-pill bg-surface-muted text-ink">
            <ShoppingBag size={16} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="text-[13px] font-semibold leading-[18px] text-ink">
              {open ? "Hide order summary" : "Order summary"}
            </span>
            <span className="text-[12px] leading-4 text-ink-muted">
              {countLabel}
            </span>
          </span>
        </span>

        <span className="flex shrink-0 items-center gap-2">
          <span className="text-[15px] font-bold leading-[20px] tabular-nums text-ink">
            {formattedTotal}
          </span>
          <ChevronDown
            size={18}
            strokeWidth={1.75}
            aria-hidden="true"
            className={clx("text-ink-muted transition-transform duration-150", {
              "rotate-180": open,
            })}
          />
        </span>
      </button>

      <div
        id="checkout-summary-content"
        className={clx("p-5 pt-2 small:block small:p-6", {
          "border-t border-line pt-5": open,
          "hidden small:block": !open,
        })}
      >
        {children}
      </div>
    </div>
  )
}
