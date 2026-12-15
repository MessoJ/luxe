"use client"
import { RadioGroup } from "@headlessui/react"
import {
  getPaymentInfo,
  isStripeLike,
  LUXE_DARAJA_PROVIDER_ID,
  LUXE_PAYSTACK_PROVIDER_ID,
} from "@lib/constants"
import { initiatePaymentSession } from "@lib/data/cart"
import { formatCustomerError } from "@lib/util/checkout-error"
import ErrorMessage from "@modules/checkout/components/error-message"
import PaymentContainer, {
  StripePaymentContainer,
} from "@modules/checkout/components/payment-container"
import {
  Button,
  Heading,
  Text,
  clx,
} from "@modules/common/components/ui"
import {
  checkoutCardClassName,
  CheckoutStepBadge,
} from "../step-badge"
import { HttpTypes } from "@medusajs/types"
import { CreditCard } from "lucide-react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useCallback, useState } from "react"

const Payment = ({
  cart,
  availablePaymentMethods,
}: {
  cart: HttpTypes.StoreCart
  availablePaymentMethods: { id: string }[]
}) => {
  const activeSession = cart.payment_collection?.payment_sessions?.find(
    (paymentSession) => paymentSession.status === "pending"
  )

  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [paymentComplete, setPaymentComplete] = useState(false)
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState(
    activeSession?.provider_id ?? ""
  )

  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  const isOpen = searchParams.get("step") === "payment"

  const setPaymentMethod = async (method: string) => {
    setError(null)
    setSelectedPaymentMethod(method)
    if (isStripeLike(method)) {
      const result = await initiatePaymentSession(cart, {
        provider_id: method,
      })
      if (!result.ok) {
        setError(result.error)
      }
    }
  }

  const paidByGiftcard = !!(
    (cart as unknown as Record<string, unknown>)?.gift_cards && ((cart as unknown as Record<string, unknown>)?.gift_cards as unknown[])?.length > 0 && cart?.total === 0
  )

  const paymentReady =
    (activeSession && (cart?.shipping_methods?.length ?? 0) !== 0) || paidByGiftcard

  const createQueryString = useCallback(
    (name: string, value: string) => {
      const params = new URLSearchParams(searchParams)
      params.set(name, value)

      return params.toString()
    },
    [searchParams]
  )

  const handleEdit = () => {
    setError(null)
    router.push(pathname + "?" + createQueryString("step", "payment"), {
      scroll: false,
    })
  }

  const handleSubmit = async () => {
    setIsLoading(true)
    try {
      const shouldInputPaymentDetails =
        isStripeLike(selectedPaymentMethod) && !activeSession

      const checkActiveSession =
        activeSession?.provider_id === selectedPaymentMethod

      if (!checkActiveSession) {
        const result = await initiatePaymentSession(cart, {
          provider_id: selectedPaymentMethod,
        })
        if (!result.ok) {
          setError(result.error)
          return
        }
      }

      if (!shouldInputPaymentDetails) {
        router.push(pathname + "?" + createQueryString("step", "review"), {
          scroll: false,
        })
        router.refresh()
      }
    } catch (err) {
      setError(formatCustomerError(err, undefined, "payment"))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <section
      className={checkoutCardClassName({
        isOpen,
        isComplete: Boolean(paymentReady),
      })}
    >
      <div className="flex flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <CheckoutStepBadge
            stepNumber={3}
            isOpen={isOpen}
            isComplete={Boolean(paymentReady)}
          />
          <Heading
            level="h2"
            className={clx("text-[20px] font-bold leading-[26px] text-ink", {
              "text-ink-muted": !isOpen && !paymentReady,
            })}
          >
            Payment
          </Heading>
        </div>
        {!isOpen && paymentReady && (
          <button
            type="button"
            onClick={handleEdit}
            className="inline-flex min-h-9 items-center rounded-pill border border-line bg-surface px-3.5 py-1.5 text-[13px] font-semibold text-ink transition-colors hover:border-line-strong hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            data-testid="edit-payment-button"
          >
            Edit
          </button>
        )}
      </div>
      <div>
        <div className={isOpen ? "mt-5 block" : "hidden"}>
          <Text className="mb-4 text-[13px] leading-[18px] text-ink-muted">
            Select how you would like to pay for your order.
          </Text>
          {!paidByGiftcard && availablePaymentMethods?.length ? (
            <RadioGroup
              value={selectedPaymentMethod}
              onChange={(value: string) => setPaymentMethod(value)}
              className="flex flex-col gap-3"
            >
              {availablePaymentMethods.map((paymentMethod) => (
                <div key={paymentMethod.id}>
                  {isStripeLike(paymentMethod.id) ? (
                    <StripePaymentContainer
                      paymentProviderId={paymentMethod.id}
                      selectedPaymentOptionId={selectedPaymentMethod}
                      setError={setError}
                      setPaymentComplete={setPaymentComplete}
                    />
                  ) : (
                    <PaymentContainer
                      paymentProviderId={paymentMethod.id}
                      selectedPaymentOptionId={selectedPaymentMethod}
                    />
                  )}
                </div>
              ))}
            </RadioGroup>
          ) : null}

          {paidByGiftcard && (
            <div className="rounded-tile border border-line bg-canvas/50 p-4">
              <Text className="text-[12px] font-semibold uppercase tracking-wide text-ink-muted">
                Payment method
              </Text>
              <Text
                className="mt-1 text-[15px] font-semibold text-ink"
                data-testid="payment-method-summary"
              >
                Gift card
              </Text>
            </div>
          )}

          <ErrorMessage
            error={error}
            context="payment"
            showSupportLink={Boolean(error)}
            data-testid="payment-method-error-message"
          />

          <Button
            size="large"
            className="mt-6 w-full sm:w-auto"
            onClick={handleSubmit}
            isLoading={isLoading}
            disabled={
              (isStripeLike(selectedPaymentMethod) && !paymentComplete) ||
              (!selectedPaymentMethod && !paidByGiftcard) ||
              (selectedPaymentMethod === LUXE_PAYSTACK_PROVIDER_ID &&
                !cart.email)
            }
            data-testid="submit-payment-button"
          >
            {!activeSession && isStripeLike(selectedPaymentMethod)
              ? "Enter payment details"
              : "Continue to review"}
          </Button>
        </div>

        <div className={isOpen ? "hidden" : "block"}>
          {cart && paymentReady && activeSession ? (
            <div className="mt-4 grid grid-cols-1 gap-4 rounded-tile border border-line/80 bg-canvas/50 p-4 sm:grid-cols-2">
              <div className="flex flex-col gap-0.5">
                <Text className="text-[12px] font-semibold uppercase tracking-wide text-ink-muted">
                  Payment method
                </Text>
                <Text
                  className="text-[15px] font-semibold text-ink"
                  data-testid="payment-method-summary"
                >
                  {getPaymentInfo(activeSession?.provider_id)?.title ||
                    activeSession?.provider_id}
                </Text>
              </div>
              <div className="flex flex-col gap-0.5">
                <Text className="text-[12px] font-semibold uppercase tracking-wide text-ink-muted">
                  Payment details
                </Text>
                <div
                  className="flex items-center gap-2.5 text-[14px] text-ink-muted"
                  data-testid="payment-details-summary"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-tile bg-surface text-ink">
                    {getPaymentInfo(selectedPaymentMethod)?.icon || (
                      <CreditCard size={16} strokeWidth={1.75} />
                    )}
                  </span>
                  <Text className="text-[14px] text-ink-muted">
                    {activeSession.provider_id === LUXE_DARAJA_PROVIDER_ID
                      ? "Approve the prompt on your phone"
                      : activeSession.provider_id === LUXE_PAYSTACK_PROVIDER_ID
                        ? "Secure card checkout opens next"
                        : "Another step will appear"}
                  </Text>
                </div>
              </div>
            </div>
          ) : paidByGiftcard ? (
            <div className="mt-4 rounded-tile border border-line/80 bg-canvas/50 p-4">
              <Text className="text-[12px] font-semibold uppercase tracking-wide text-ink-muted">
                Payment method
              </Text>
              <Text
                className="mt-1 text-[15px] font-semibold text-ink"
                data-testid="payment-method-summary"
              >
                Gift card
              </Text>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  )
}

export default Payment
