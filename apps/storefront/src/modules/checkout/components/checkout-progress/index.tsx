"use client"

import { HttpTypes } from "@medusajs/types"
import { clx } from "@modules/common/components/ui"
import { Check } from "lucide-react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"

type CheckoutStepId = "address" | "delivery" | "payment" | "review"

const STEPS: { id: CheckoutStepId; number: number; label: string }[] = [
  { id: "address", number: 1, label: "Address" },
  { id: "delivery", number: 2, label: "Delivery" },
  { id: "payment", number: 3, label: "Payment" },
  { id: "review", number: 4, label: "Review" },
]

function normalizeStep(rawStep: string | null): CheckoutStepId {
  if (
    rawStep === "address" ||
    rawStep === "delivery" ||
    rawStep === "payment" ||
    rawStep === "review"
  ) {
    return rawStep
  }
  return "address"
}

export default function CheckoutProgress({
  cart,
}: {
  cart: HttpTypes.StoreCart
}) {
  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const activeStep = normalizeStep(searchParams.get("step"))
  const activeIndex = STEPS.findIndex((step) => step.id === activeStep)

  const hasAddress = Boolean(
    cart.shipping_address?.address_1 &&
      cart.shipping_address?.city &&
      cart.email,
  )
  const hasDelivery = (cart.shipping_methods?.length ?? 0) > 0
  const hasPayment = Boolean(
    cart.payment_collection?.payment_sessions?.length ||
      ((cart as unknown as Record<string, unknown>)?.total === 0),
  )

  const stepComplete: Record<CheckoutStepId, boolean> = {
    address: hasAddress,
    delivery: hasDelivery,
    payment: hasPayment,
    review: false,
  }

  return (
    <header className="mb-6 flex flex-col gap-4 border-b border-line pb-5 sm:mb-8 sm:pb-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="font-serif text-[30px] font-normal leading-[36px] text-ink sm:text-[36px] sm:leading-[42px] text-balance">
          Checkout
        </h1>
        <p className="text-[13px] leading-[18px] text-ink-muted">
          Discreetly wrapped and verified at every step.
        </p>
      </div>

      <nav aria-label="Checkout progress">
        <ol className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5 sm:flex-wrap sm:gap-2.5 sm:overflow-visible sm:pb-0">
          {STEPS.map((step, index) => {
            const isActive = step.id === activeStep
            const isDone =
              stepComplete[step.id] && !isActive && index < activeIndex
            const canJump =
              !isActive &&
              (index < activeIndex || stepComplete[step.id])

            return (
              <li key={step.id} className="shrink-0">
                <button
                  type="button"
                  disabled={!canJump}
                  onClick={() => {
                    if (canJump) {
                      router.push(`${pathname}?step=${step.id}`, {
                        scroll: false,
                      })
                    }
                  }}
                  aria-current={isActive ? "step" : undefined}
                  className={clx(
                    "flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-pill border px-3 py-1.5 text-[13px] leading-4 font-semibold transition-colors sm:min-h-11 sm:px-3.5",
                    {
                      "border-ink bg-ink text-ink-inverse": isActive,
                      "border-line bg-surface text-ink hover:border-line-strong":
                        !isActive && isDone,
                      "border-line/80 bg-surface-muted/70 text-ink-muted cursor-default":
                        !isActive && !isDone,
                    },
                  )}
                >
                  <span
                    className={clx(
                      "flex size-5 shrink-0 items-center justify-center rounded-pill text-[11px] font-semibold tabular-nums",
                      {
                        "bg-surface text-ink": isActive,
                        "bg-success-soft text-success": !isActive && isDone,
                        "bg-canvas text-ink-muted": !isActive && !isDone,
                      },
                    )}
                  >
                    {isDone ? (
                      <Check size={12} strokeWidth={2.25} aria-hidden="true" />
                    ) : (
                      step.number
                    )}
                  </span>
                  <span>{step.label}</span>
                </button>
              </li>
            )
          })}
        </ol>
      </nav>
    </header>
  )
}
