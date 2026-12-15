"use client"

import type { HttpTypes } from "@medusajs/types"
import { useActionState, useState } from "react"
import {
  createCustomerReturnRequest,
  type ReturnRequestState,
} from "@lib/data/returns"
import ErrorMessage from "@modules/checkout/components/error-message"
import { SubmitButton } from "@modules/checkout/components/submit-button"

type ReturnShippingOption = {
  id: string
  name: string
  amount?: number | null
  currency_code?: string
}

type OrderReturnsProps = {
  order: HttpTypes.StoreOrder
  options: ReturnShippingOption[]
  deliveredAt: string | null
  error?: string
}

const initialState: ReturnRequestState = {
  success: false,
  error: null,
  returnId: null,
}

function isWithinWindow(deliveredAt: string | null): boolean {
  if (!deliveredAt) {
    return false
  }

  const elapsed = Date.now() - Date.parse(deliveredAt)
  return Number.isFinite(elapsed) && elapsed >= 0 && elapsed <= 14 * 24 * 60 * 60 * 1000
}

function getReturnableQuantity(item: HttpTypes.StoreOrderLineItem): number {
  const detail = item.detail
  return Math.max(
    0,
    detail.fulfilled_quantity -
      detail.return_requested_quantity -
      detail.return_received_quantity -
      detail.return_dismissed_quantity,
  )
}

function isHygieneSealed(item: HttpTypes.StoreOrderLineItem): boolean {
  return item.product?.metadata?.hygiene_sealed === true
}

const OrderReturns = ({
  order,
  options,
  deliveredAt,
  error,
}: OrderReturnsProps) => {
  const [state, formAction] = useActionState(
    createCustomerReturnRequest,
    initialState,
  )
  const [clientError, setClientError] = useState<string | null>(null)
  const items = (order.items ?? []).filter(
    (item) => getReturnableQuantity(item) > 0,
  )
  const hasHygieneSealedItems = items.some(isHygieneSealed)
  const eligible = isWithinWindow(deliveredAt)

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    const formData = new FormData(event.currentTarget)
    const selectedItems = formData.getAll("item_id")
    if (selectedItems.length === 0) {
      event.preventDefault()
      setClientError("Select at least one item you would like to return.")
      return
    }
    setClientError(null)
  }

  return (
    <section
      className="rounded-card border border-line bg-canvas p-5"
      aria-labelledby="order-returns-heading"
      data-testid="order-returns"
    >
      <h2
        id="order-returns-heading"
        className="font-serif text-[20px] font-normal leading-7 text-ink"
      >
        Request a return
      </h2>
      {error ? (
        <ErrorMessage
          error={error}
          context="order"
          showSupportLink
          className="mt-3"
        />
      ) : !eligible ? (
        <p className="mt-2 text-[13px] leading-[19px] text-ink-muted">
          Return requests are available within 14 days of confirmed delivery.
        </p>
      ) : state.success ? (
        <p
          className="mt-3 rounded-tile border border-success/30 bg-success-soft/60 px-3.5 py-2.5 text-[13px] text-ink"
          role="status"
        >
          Your return request was sent for review. Reference: {state.returnId}
        </p>
      ) : items.length === 0 ? (
        <p className="mt-2 text-[13px] leading-[19px] text-ink-muted">
          There are no fulfilled items available to return on this order.
        </p>
      ) : options.length === 0 ? (
        <p className="mt-2 text-[13px] leading-[19px] text-ink-muted">
          Return shipping is not configured for this order yet. Please contact
          support to request a return.
        </p>
      ) : (
        <form
          action={formAction}
          onSubmit={handleSubmit}
          className="mt-4 flex flex-col gap-4"
        >
          <input type="hidden" name="order_id" value={order.id} />
          <fieldset className="flex flex-col gap-3">
            <legend className="text-[13px] font-semibold text-ink">
              Items to return
            </legend>
            {items.map((item) => {
              const quantity = getReturnableQuantity(item)
              const hygieneSealed = isHygieneSealed(item)

              return (
                <div
                  className="flex flex-col gap-2 rounded-tile border border-line bg-surface p-3.5"
                  key={item.id}
                >
                  <label className="flex items-start gap-2.5 text-[14px] text-ink">
                    <input
                      type="checkbox"
                      name="item_id"
                      value={item.id}
                      onChange={() => {
                        if (clientError) setClientError(null)
                      }}
                      aria-label={`Return ${item.product_title}`}
                      className="mt-1"
                    />
                    <span>
                      {item.product_title}
                      {item.variant_title ? ` - ${item.variant_title}` : ""}
                      <span className="block text-[12px] text-ink-muted">
                        Up to {quantity} available
                      </span>
                    </span>
                  </label>
                  <label className="flex items-center gap-2 text-[13px] text-ink-muted">
                    Quantity
                    <input
                      className="w-20 rounded-tile border border-line bg-canvas px-2.5 py-1 text-ink"
                      type="number"
                      min={1}
                      max={quantity}
                      defaultValue={1}
                      name={`quantity:${item.id}`}
                      aria-label={`Quantity to return for ${item.product_title}`}
                    />
                  </label>
                  {hygieneSealed && (
                    <span className="text-[12px] text-ink-muted">
                      This product must be returned with its hygiene seal
                      intact.
                    </span>
                  )}
                </div>
              )
            })}
          </fieldset>

          <label className="flex items-center gap-2 text-[13px] text-ink">
            <input type="checkbox" name="condition_attested" value="yes" required />
            I confirm selected items are unused and their labels are attached.
          </label>

          {hasHygieneSealedItems && (
            <label className="flex items-center gap-2 text-[13px] text-ink">
              <input
                type="checkbox"
                name="hygiene_seal_attested"
                value="yes"
                required
              />
              I confirm any selected hygiene-sealed item has an intact seal.
            </label>
          )}

          <label className="flex flex-col gap-1.5 text-[13px] font-medium text-ink">
            Return shipping method
            <select
              name="return_shipping_option_id"
              className="h-11 rounded-tile border border-line bg-surface px-3 text-[14px] text-ink focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/20"
              required
              defaultValue=""
            >
              <option value="" disabled>
                Select a return method
              </option>
              {options.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                  {option.amount != null && option.currency_code
                    ? ` (${new Intl.NumberFormat(undefined, {
                        style: "currency",
                        currency: option.currency_code.toUpperCase(),
                      }).format(option.amount)})`
                    : ""}
                </option>
              ))}
            </select>
          </label>

          <ErrorMessage
            error={clientError ?? state.error}
            context="order"
            showSupportLink={Boolean(state.error)}
          />
          <p className="text-[12px] leading-4 text-ink-muted">
            The team will inspect the returned items before receiving them.
            Refunds are issued to the original payment method after inspection.
          </p>
          <SubmitButton variant="primary" size="small" className="w-fit rounded-pill">
            Submit return request
          </SubmitButton>
        </form>
      )}
    </section>
  )
}

export default OrderReturns
