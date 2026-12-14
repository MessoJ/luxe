"use client"

import { formatCustomerError } from "@lib/util/checkout-error"
import StorefrontErrorState from "@modules/common/components/storefront-error-state"
import { useEffect } from "react"

export default function StorefrontError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error("Storefront route error:", error)
  }, [error])

  const description = formatCustomerError(
    error,
    "We couldn't load this page right now because of a temporary connection issue.",
  )

  return (
    <StorefrontErrorState
      title="We couldn't load this page"
      description={description}
      reassurance="Your bag and account were not affected."
      onRetry={reset}
      secondaryHref="/"
      secondaryLabel="Back to home"
      supportHref="/contact"
      supportLabel="Contact customer care"
      localizedLinks
      digest={error.digest}
    />
  )
}
