"use client"

import { AlertCircle } from "lucide-react"
import Link from "next/link"
import {
  formatCustomerError,
  type CustomerErrorContext,
} from "@lib/util/checkout-error"
import { clx } from "@modules/common/components/ui"

const ErrorMessage = ({
  error,
  context = "general",
  title,
  actionLabel,
  onAction,
  showSupportLink = false,
  className,
  "data-testid": dataTestid,
}: {
  error?: string | null
  context?: CustomerErrorContext
  title?: string
  actionLabel?: string
  onAction?: () => void
  showSupportLink?: boolean
  className?: string
  "data-testid"?: string
}) => {
  if (!error) {
    return null
  }

  const safeError = formatCustomerError(error, undefined, context)

  return (
    <div
      role="alert"
      aria-live="polite"
      data-testid={dataTestid}
      className={clx(
        "mt-2.5 flex items-start gap-2.5 rounded-tile border border-danger/30 bg-danger/5 px-3.5 py-2.5 text-[13px] leading-[19px] text-danger",
        className
      )}
    >
      <AlertCircle
        size={16}
        aria-hidden="true"
        className="mt-0.5 shrink-0 text-danger"
      />
      <div className="min-w-0 flex-1 space-y-1">
        {title ? <p className="font-semibold text-danger">{title}</p> : null}
        <p>{safeError}</p>
        {(onAction && actionLabel) || showSupportLink ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-[12px] font-medium">
            {onAction && actionLabel ? (
              <button
                type="button"
                onClick={onAction}
                className="underline underline-offset-4 transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger"
              >
                {actionLabel}
              </button>
            ) : null}
            {showSupportLink ? (
              <Link
                href="/ke/contact"
                prefetch={false}
                className="underline underline-offset-4 transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger"
              >
                Need help? Contact us
              </Link>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  )
}

export default ErrorMessage
