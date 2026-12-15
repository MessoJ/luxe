"use client"
import { setAddresses } from "@lib/data/cart"
import { validateCheckoutAddress } from "@lib/util/form-validation"
import { Heading, Text } from "@modules/common/components/ui"
import Spinner from "@modules/common/icons/spinner"
import useToggleState from "@lib/hooks/use-toggle-state"
import compareAddresses from "@lib/util/compare-addresses"
import { HttpTypes } from "@medusajs/types"
import { LuxeShippingArea } from "@lib/data/fulfillment"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useActionState, useState } from "react"
import BillingAddress from "../billing_address"
import ErrorMessage from "../error-message"
import ShippingAddress from "../shipping-address"
import {
  checkoutCardClassName,
  CheckoutStepBadge,
} from "../step-badge"
import { SubmitButton } from "../submit-button"

const Addresses = ({
  cart,
  customer,
  shippingAreas,
}: {
  cart: HttpTypes.StoreCart | null
  customer: HttpTypes.StoreCustomer | null
  shippingAreas: LuxeShippingArea[]
}) => {
  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  const isOpen = searchParams.get("step") === "address"

  const { state: sameAsBilling, toggle: toggleSameAsBilling } = useToggleState(
    cart?.shipping_address && cart?.billing_address
      ? compareAddresses(cart?.shipping_address, cart?.billing_address)
      : true
  )

  const handleEdit = () => {
    router.push(pathname + "?step=address")
  }

  const [message, formAction] = useActionState(setAddresses, null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [validationError, setValidationError] = useState<string | null>(null)

  const clearFieldError = (name: string) => {
    setFieldErrors((prev) => {
      if (!prev[name]) return prev
      const next = { ...prev }
      delete next[name]
      if (Object.keys(next).length === 0) {
        setValidationError(null)
      }
      return next
    })
  }

  const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    const errors = validateCheckoutAddress(
      new FormData(event.currentTarget),
      sameAsBilling
    )
    if (Object.keys(errors).length > 0) {
      event.preventDefault()
      setFieldErrors(errors)
      setValidationError("Check the highlighted fields above to continue.")
      const firstKey = Object.keys(errors)[0]
      const target = firstKey
        ? event.currentTarget.elements.namedItem(firstKey)
        : null
      if (target && "focus" in target && typeof target.focus === "function") {
        target.focus()
      }
      return
    }
    setFieldErrors({})
    setValidationError(null)
  }

  const hasAddress = Boolean(
    cart?.shipping_address && cart?.billing_address && cart?.email
  )

  return (
    <section
      className={checkoutCardClassName({ isOpen, isComplete: hasAddress })}
    >
      <div className="flex flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <CheckoutStepBadge
            stepNumber={1}
            isOpen={isOpen}
            isComplete={hasAddress}
          />
          <Heading
            level="h2"
            className="text-[20px] font-bold leading-[26px] text-ink"
          >
            Shipping Address
          </Heading>
        </div>
        {!isOpen && cart?.shipping_address && (
          <button
            type="button"
            onClick={handleEdit}
            className="inline-flex min-h-9 items-center rounded-pill border border-line bg-surface px-3.5 py-1.5 text-[13px] font-semibold text-ink transition-colors hover:border-line-strong hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            data-testid="edit-address-button"
          >
            Edit
          </button>
        )}
      </div>
      {isOpen ? (
        <form
          action={formAction}
          onSubmit={handleFormSubmit}
          noValidate
          className="mt-5"
        >
          <div
            className="rounded-tile border border-line/70 bg-canvas/45 p-3.5 sm:p-5"
            data-testid="shipping-address-form-panel"
          >
            <ShippingAddress
              customer={customer}
              checked={sameAsBilling}
              onChange={toggleSameAsBilling}
              cart={cart}
              shippingAreas={shippingAreas}
              fieldErrors={fieldErrors}
              onClearFieldError={clearFieldError}
            />

            {!sameAsBilling && (
              <div className="mt-6 border-t border-line pt-6">
                <Heading
                  level="h3"
                  className="pb-4 text-[17px] font-semibold leading-[22px] text-ink"
                >
                  Billing address
                </Heading>

                <BillingAddress
                  cart={cart}
                  fieldErrors={fieldErrors}
                  onClearFieldError={clearFieldError}
                />
              </div>
            )}
          </div>
          <div className="mt-6">
            <SubmitButton
              size="large"
              className="w-full sm:w-auto"
              data-testid="submit-address-button"
            >
              Continue to delivery
            </SubmitButton>
            <ErrorMessage
              error={validationError ?? message}
              context="checkout"
              showSupportLink={Boolean(message && !validationError)}
              data-testid="address-error-message"
            />
          </div>
        </form>
      ) : (
        <div className="mt-4">
          {cart && cart.shipping_address ? (
            <div className="grid min-w-0 grid-cols-1 gap-4 rounded-tile border border-line/80 bg-canvas/50 p-4 sm:grid-cols-3 sm:gap-6">
              <div
                className="flex min-w-0 flex-col gap-0.5"
                data-testid="shipping-address-summary"
              >
                <Text className="mb-1 text-[12px] font-semibold uppercase tracking-wide text-ink-muted">
                  Shipping Address
                </Text>
                <Text className="break-words text-[14px] font-medium leading-5 text-ink">
                  {cart.shipping_address.first_name}{" "}
                  {cart.shipping_address.last_name}
                </Text>
                <Text className="break-words text-[14px] leading-5 text-ink-muted">
                  {cart.shipping_address.address_1}{" "}
                  {cart.shipping_address.address_2}
                </Text>
                <Text className="text-[14px] leading-5 text-ink-muted">
                  {[
                    cart.shipping_address.postal_code,
                    cart.shipping_address.city,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </Text>
                <Text className="text-[14px] leading-5 text-ink-muted">
                  {cart.shipping_address.country_code?.toUpperCase()}
                </Text>
              </div>

              <div
                className="flex min-w-0 flex-col gap-0.5"
                data-testid="shipping-contact-summary"
              >
                <Text className="mb-1 text-[12px] font-semibold uppercase tracking-wide text-ink-muted">
                  Contact
                </Text>
                <Text className="break-words text-[14px] leading-5 text-ink">
                  {cart.shipping_address.phone}
                </Text>
                <Text className="break-all text-[14px] leading-5 text-ink-muted">
                  {cart.email}
                </Text>
              </div>

              <div
                className="flex min-w-0 flex-col gap-0.5"
                data-testid="billing-address-summary"
              >
                <Text className="mb-1 text-[12px] font-semibold uppercase tracking-wide text-ink-muted">
                  Billing Address
                </Text>

                {sameAsBilling ? (
                  <Text className="text-[14px] leading-5 text-ink-muted">
                    Billing and delivery address are the same.
                  </Text>
                ) : (
                  <>
                    <Text className="break-words text-[14px] font-medium leading-5 text-ink">
                      {cart.billing_address?.first_name}{" "}
                      {cart.billing_address?.last_name}
                    </Text>
                    <Text className="break-words text-[14px] leading-5 text-ink-muted">
                      {cart.billing_address?.address_1}{" "}
                      {cart.billing_address?.address_2}
                    </Text>
                    <Text className="text-[14px] leading-5 text-ink-muted">
                      {[
                        cart.billing_address?.postal_code,
                        cart.billing_address?.city,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </Text>
                    <Text className="text-[14px] leading-5 text-ink-muted">
                      {cart.billing_address?.country_code?.toUpperCase()}
                    </Text>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div>
              <Spinner />
            </div>
          )}
        </div>
      )}
    </section>
  )
}

export default Addresses
