"use client"

type CartItemSelectProps = {
  quantity: number
  disabled?: boolean
  onChange: (quantity: number) => void
}

const CartItemSelect = ({
  quantity,
  disabled = false,
  onChange,
}: CartItemSelectProps) => (
  <div
    className="inline-flex h-10 items-center rounded-pill border border-line"
    role="group"
    aria-label="Quantity"
  >
    <button
      type="button"
      className="size-10 rounded-full text-lg text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:text-ink-faint"
      aria-label="Decrease quantity"
      disabled={disabled || quantity <= 1}
      onClick={() => onChange(quantity - 1)}
    >
      -
    </button>
    <span
      className="min-w-6 text-center text-sm tabular-nums text-ink"
      aria-live="polite"
    >
      {quantity}
    </span>
    <button
      type="button"
      className="size-10 rounded-full text-lg text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:text-ink-faint"
      aria-label="Increase quantity"
      disabled={disabled}
      onClick={() => onChange(quantity + 1)}
    >
      +
    </button>
  </div>
)

export default CartItemSelect
