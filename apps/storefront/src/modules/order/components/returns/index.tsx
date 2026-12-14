"use client"

import type { HttpTypes } from "@medusajs/types"
import { useActionState } from "react"
import {
  createCustomerReturnRequest,
  type ReturnRequestState,
} from "@lib/data/returns"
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
  const items = (order.items ?? []).filter(
    (item) => getReturnableQuantity(item) > 0,
  )
  const hasHygieneSealedItems = items.some(isHygieneSealed)
  const eligible = isWithinWindow(deliveredAt)

  return (
    <section
      className="rounded-lg border border-ui-border-base bg-white p-4"
      aria-labelledby="order-returns-heading"
      data-testid="order-returns"
    >
      <h2 id="order-returns-heading" className="text-lg-semi">
        Request a return
      </h2>
      {error ? (
        <p className="mt-2 text-sm text-ui-fg-error" role="alert">
          Return information could not be loaded: {error}
        </p>
      ) : !eligible ? (
        <p className="mt-2 text-sm text-ui-fg-subtle">
          Return requests are available within 14 days of confirmed delivery.
        </p>
      ) : state.success ? (
        <p className="mt-2 text-sm text-ui-fg-base" role="status">
          Your return request was sent for review. Reference: {state.returnId}
        </p>
      ) : items.length === 0 ? (
        <p className="mt-2 text-sm text-ui-fg-subtle">
          There are no fulfilled items available to return on this order.
        </p>
      ) : options.length === 0 ? (
        <p className="mt-2 text-sm text-ui-fg-subtle">
          Return shipping is not configured for this order yet. Please contact
          support to request a return.
        </p>
      ) : (
        <form action={formAction} className="mt-4 flex flex-col gap-4">
          <input type="hidden" name="order_id" value={order.id} />
          <fieldset className="flex flex-col gap-3">
            <legend className="text-sm font-medium">Items to return</legend>
            {items.map((item) => {
              const quantity = getReturnableQuantity(item)
              const hygieneSealed = isHygieneSealed(item)

              return (
                <div
                  className="flex flex-col gap-2 rounded border border-ui-border-base p-3"
                  key={item.id}
                >
                  <label className="flex items-start gap-2 text-sm">
                    <input
                      type="checkbox"
                      name="item_id"
                      value={item.id}
                      aria-label={`Return ${item.product_title}`}
                    />
                    <span>
                      {item.product_title}
                      {item.variant_title ? ` - ${item.variant_title}` : ""}
                      <span className="block text-xs text-ui-fg-subtle">
                        Up to {quantity} available
                      </span>
                    </span>
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    Quantity
                    <input
                      className="w-20 rounded border border-ui-border-base px-2 py-1"
                      type="number"
                      min={1}
                      max={quantity}
                      defaultValue={1}
                      name={`quantity:${item.id}`}
                      aria-label={`Quantity to return for ${item.product_title}`}
                    />
                  </label>
                  {hygieneSealed && (
                    <span className="text-xs text-ui-fg-subtle">
                      This product must be returned with its hygiene seal
                      intact.
                    </span>
                  )}
                </div>
              )
            })}
          </fieldset>

          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="condition_attested" value="yes" required />
            I confirm selected items are unused and their labels are attached.
          </label>

          {hasHygieneSealedItems && (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="hygiene_seal_attested"
                value="yes"
                required
              />
              I confirm any selected hygiene-sealed item has an intact seal.
            </label>
          )}

          <label className="flex flex-col gap-1 text-sm">
            Return shipping method
            <select
              name="return_shipping_option_id"
              className="rounded border border-ui-border-base bg-white px-3 py-2"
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

          {state.error && (
            <p className="text-sm text-ui-fg-error" role="alert">
              {state.error}
            </p>
          )}
          <p className="text-xs text-ui-fg-subtle">
            The team will inspect the returned items before receiving them.
            Refunds are issued to the original payment method after inspection.
          </p>
          <SubmitButton variant="primary" size="small" className="w-fit">
            Submit return request
          </SubmitButton>
        </form>
      )}
    </section>
  )
}

export default OrderReturns
