"use client"

import { Heading, Text, clx } from "@modules/common/components/ui"
import { HttpTypes } from "@medusajs/types"
import { Lock } from "lucide-react"
import { useSearchParams } from "next/navigation"
import PaymentButton from "../payment-button"
import {
  checkoutCardClassName,
  CheckoutStepBadge,
} from "../step-badge"

const Review = ({ cart }: { cart: HttpTypes.StoreCart }) => {
  const searchParams = useSearchParams()

  const isOpen = searchParams.get("step") === "review"

  const paidByGiftcard = !!(
    (cart as unknown as Record<string, unknown>)?.gift_cards && ((cart as unknown as Record<string, unknown>)?.gift_cards as unknown[])?.length > 0 && cart?.total === 0
  )

  const previousStepsCompleted =
    cart.shipping_address &&
    (cart.shipping_methods?.length ?? 0) > 0 &&
    (cart.payment_collection || paidByGiftcard)

  const discreetPackaging = cart.metadata?.discreet_packaging !== false

  return (
    <section
      className={checkoutCardClassName({ isOpen, isComplete: false })}
    >
      <div className="flex flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <CheckoutStepBadge
            stepNumber={4}
            isOpen={isOpen}
            isComplete={false}
          />
          <Heading
            level="h2"
            className={clx("text-[20px] font-bold leading-[26px] text-ink", {
              "text-ink-muted": !isOpen,
            })}
          >
            Review
          </Heading>
        </div>
      </div>
      {isOpen && previousStepsCompleted && (
        <div className="mt-5 flex flex-col gap-5">
          <div className="flex flex-col gap-1.5 rounded-tile border border-line/80 bg-canvas/50 p-4">
            <Text className="text-[14px] leading-5 text-ink">
              Review your order details, then continue to secure payment.
            </Text>
            {discreetPackaging && (
              <p className="flex items-center gap-1.5 text-[12px] leading-4 text-ink-muted">
                <Lock size={12} strokeWidth={1.75} aria-hidden="true" />
                <span>Discreet unbranded outer packaging is enabled.</span>
              </p>
            )}
          </div>
          <PaymentButton cart={cart} data-testid="submit-order-button" />
        </div>
      )}
    </section>
  )
}

export default Review
