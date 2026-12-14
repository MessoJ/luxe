import { clx } from "@modules/common/components/ui"
import { Check } from "lucide-react"

export function CheckoutStepBadge({
  stepNumber,
  isOpen,
  isComplete,
}: {
  stepNumber: number
  isOpen: boolean
  isComplete: boolean
}) {
  return (
    <span
      className={clx(
        "flex size-7 shrink-0 items-center justify-center rounded-pill text-[12px] font-semibold tabular-nums",
        {
          "bg-ink text-ink-inverse": isOpen,
          "bg-success-soft text-success": !isOpen && isComplete,
          "bg-surface-muted text-ink-muted": !isOpen && !isComplete,
        },
      )}
      aria-hidden="true"
    >
      {!isOpen && isComplete ? (
        <Check size={14} strokeWidth={2.25} />
      ) : (
        stepNumber
      )}
    </span>
  )
}

export function checkoutCardClassName({
  isOpen,
  isComplete,
}: {
  isOpen: boolean
  isComplete: boolean
}) {
  return clx(
    "rounded-card border bg-surface p-5 shadow-card transition-colors sm:p-7",
    {
      "border-line-strong/35": isOpen,
      "border-line": !isOpen && isComplete,
      "border-line/70 bg-surface/85": !isOpen && !isComplete,
    },
  )
}
