"use client"

import { transferCart } from "@lib/data/customer"
import { formatCustomerError } from "@lib/util/checkout-error"
import { AlertCircle } from "lucide-react"
import { StoreCart, StoreCustomer } from "@medusajs/types"
import { Button } from "@modules/common/components/ui"
import { useState } from "react"

function CartMismatchBanner(props: {
  customer: StoreCustomer
  cart: StoreCart
}) {
  const { customer, cart } = props
  const [isPending, setIsPending] = useState(false)
  const [actionText, setActionText] = useState("Try linking again")
  const [transferError, setTransferError] = useState<string | null>(null)

  if (!customer || !!cart.customer_id) {
    return null
  }

  const handleSubmit = async () => {
    try {
      setTransferError(null)
      setIsPending(true)
      setActionText("Linking bag…")

      await transferCart()
    } catch (error) {
      setTransferError(
        formatCustomerError(
          error,
          "We couldn't link your guest bag just yet. Your items are safe — try again in a moment.",
          "cart"
        )
      )
      setActionText("Try linking again")
      setIsPending(false)
    }
  }

  return (
    <div
      role="status"
      className="mx-auto mt-3 flex max-w-4xl flex-col items-center justify-center gap-1 rounded-tile border border-warning/30 bg-surface px-4 py-2.5 text-center text-[13px] leading-[19px] text-ink shadow-card"
    >
      <div className="flex flex-col items-center gap-1.5 sm:flex-row sm:gap-2.5">
        <span className="flex items-center gap-1.5 font-medium">
          <AlertCircle size={15} aria-hidden="true" className="shrink-0 text-warning" />
          We couldn&apos;t link your guest bag to your account yet. Your items
          are saved.
        </span>

        <span aria-hidden="true" className="hidden sm:inline text-ink-muted">
          ·
        </span>

        <Button
          variant="transparent"
          className="h-auto bg-transparent p-0 text-[13px] font-semibold text-ink underline underline-offset-4 hover:bg-transparent hover:opacity-80 active:bg-transparent focus:bg-transparent disabled:opacity-50"
          size="small"
          disabled={isPending}
          onClick={handleSubmit}
        >
          {actionText}
        </Button>
      </div>
      {transferError ? (
        <p role="alert" className="text-[12px] text-danger">
          {transferError}
        </p>
      ) : null}
    </div>
  )
}

export default CartMismatchBanner
