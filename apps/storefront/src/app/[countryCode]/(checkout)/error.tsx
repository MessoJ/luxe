"use client"

import { formatCustomerError } from "@lib/util/checkout-error"
import StorefrontErrorState from "@modules/common/components/storefront-error-state"
import { useEffect } from "react"

export default function CheckoutError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error("Checkout route error:", error)
  }, [error])

  const description = formatCustomerError(
    error,
    "We couldn't load this checkout step right now.",
    "checkout",
  )

  return (
    <StorefrontErrorState
      eyebrow="Checkout paused"
      title="We couldn't complete that step"
      description={description}
      reassurance="Your bag is saved and no payment was charged."
      onRetry={reset}
      secondaryHref="/cart"
      secondaryLabel="Return to bag"
      supportHref="/contact"
      supportLabel="Need help? Contact us"
      localizedLinks
      digest={error.digest}
    />
  )
}
