"use client"

import {
  isAdyen,
  isManual,
  isStripeLike,
  LUXE_DARAJA_PROVIDER_ID,
  LUXE_PAYSTACK_PROVIDER_ID,
} from "@lib/constants"
import {
  getMpesaPaymentStatus,
  placeOrder,
  resendMpesaPrompt,
} from "@lib/data/cart"
import { formatCustomerError } from "@lib/util/checkout-error"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import { Button, Text } from "@modules/common/components/ui"
import Spinner from "@modules/common/icons/spinner"
import { useElements, useStripe } from "@stripe/react-stripe-js"
import { useParams, useRouter } from "next/navigation"
import React, { useCallback, useEffect, useState } from "react"
import ErrorMessage from "../error-message"
import { getPaymentErrorMessage } from "@lib/util/payment-error"
import AdyenPaymentButton from "./adyen-payment-button"

type PaymentButtonProps = {
  cart: HttpTypes.StoreCart
  "data-testid": string
}

const PaymentButton: React.FC<PaymentButtonProps> = ({
  cart,
  "data-testid": dataTestId,
}) => {
  const notReady =
    !cart ||
    !cart.shipping_address ||
    !cart.billing_address ||
    !cart.email ||
    (cart.shipping_methods?.length ?? 0) < 1

  const paymentSession =
    cart.payment_collection?.payment_sessions?.find((session) =>
      ["pending", "pending_authorization", "authorized", "captured"].includes(
        String(session.status)
      )
    ) ?? cart.payment_collection?.payment_sessions?.[0]

  switch (true) {
    case isStripeLike(paymentSession?.provider_id):
      return (
        <StripePaymentButton
          notReady={notReady}
          cart={cart}
          data-testid={dataTestId}
        />
      )
    case isAdyen(paymentSession?.provider_id):
      return (
        <AdyenPaymentButton
          notReady={notReady}
          cart={cart}
          data-testid={dataTestId}
        />
      )
    case paymentSession?.provider_id === LUXE_PAYSTACK_PROVIDER_ID:
      return (
        <PaystackPaymentButton
          notReady={notReady}
          paymentSession={paymentSession}
          data-testid={dataTestId}
        />
      )
    case paymentSession?.provider_id === LUXE_DARAJA_PROVIDER_ID:
      return (
        <MpesaPaymentButton
          notReady={notReady}
          cart={cart}
          paymentSession={paymentSession}
          data-testid={dataTestId}
        />
      )
    case isManual(paymentSession?.provider_id):
      return (
        <ManualTestPaymentButton notReady={notReady} data-testid={dataTestId} />
      )
    default:
      return <Button disabled>Select a payment method</Button>
  }
}

const PaystackPaymentButton = ({
  paymentSession,
  notReady,
  "data-testid": dataTestId,
}: {
  paymentSession: NonNullable<
    NonNullable<
      NonNullable<HttpTypes.StoreCart["payment_collection"]>["payment_sessions"]
    >[number]
  >
  notReady: boolean
  "data-testid"?: string
}) => {
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const handlePayment = () => {
    const authorizationUrl = paymentSession.data?.authorization_url
    if (
      typeof authorizationUrl !== "string" ||
      !URL.canParse(authorizationUrl)
    ) {
      setErrorMessage(
        "The secure Paystack checkout link isn't ready yet. You haven't been charged — go back to Payment and try again."
      )
      return
    }

    const parsedUrl = new URL(authorizationUrl)
    if (
      parsedUrl.protocol !== "https:" ||
      parsedUrl.hostname !== "checkout.paystack.com"
    ) {
      setErrorMessage(
        "The secure Paystack checkout link isn't ready yet. You haven't been charged — go back to Payment and try again."
      )
      return
    }

    setSubmitting(true)
    window.location.assign(authorizationUrl)
  }

  return (
    <>
      <Button
        disabled={notReady || submitting}
        onClick={handlePayment}
        size="large"
        isLoading={submitting}
        data-testid={dataTestId}
      >
        Continue to secure payment
      </Button>
      <ErrorMessage
        error={errorMessage}
        context="payment"
        data-testid="paystack-payment-error-message"
      />
    </>
  )
}

const MPESA_POLL_INTERVAL_MS = 5000
const MPESA_MAX_POLL_ATTEMPTS = 36

function formatMaskedMpesaPhone(rawPhone: unknown): string {
  if (typeof rawPhone !== "string") {
    return "your M-Pesa phone"
  }
  const digits = rawPhone.replace(/\D/g, "")
  const local = digits.startsWith("254")
    ? `0${digits.slice(3)}`
    : digits
  if (/^0[17]\d{8}$/.test(local)) {
    return `${local.slice(0, 2)}•• ••• ${local.slice(-3)}`
  }
  return "your M-Pesa phone"
}

const MpesaPaymentButton = ({
  cart,
  paymentSession,
  notReady,
  "data-testid": dataTestId,
}: {
  cart: HttpTypes.StoreCart
  paymentSession: NonNullable<
    NonNullable<
      NonNullable<HttpTypes.StoreCart["payment_collection"]>["payment_sessions"]
    >[number]
  >
  notReady: boolean
  "data-testid"?: string
}) => {
  const router = useRouter()
  const [pollPhase, setPollPhase] = useState<
    "polling" | "captured" | "failed" | "timeout"
  >("polling")
  const [pollCycle, setPollCycle] = useState(0)
  const [checkingNow, setCheckingNow] = useState(false)
  const [resending, setResending] = useState(false)
  const [placingOrder, setPlacingOrder] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const maskedPhone = formatMaskedMpesaPhone(paymentSession.data?.phone_number)
  const formattedTotal = convertToLocale({
    amount: cart.total ?? 0,
    currency_code: cart.currency_code ?? "kes",
  })

  const completePaidOrder = useCallback(async () => {
    setPlacingOrder(true)
    setErrorMessage(null)
    try {
      await placeOrder()
    } catch (err) {
      setErrorMessage(
        formatCustomerError(
          err,
          "We received your payment, but couldn't finish placing the order automatically. Contact us with your M-Pesa reference so we can confirm it right away.",
          "payment"
        )
      )
      setPlacingOrder(false)
    }
  }, [])

  useEffect(() => {
    if (notReady || pollPhase !== "polling") {
      return
    }

    let active = true
    let attempts = 0
    let inFlight = false

    const pollOnce = async () => {
      if (!active || inFlight) {
        return
      }
      inFlight = true
      attempts += 1

      try {
        const result = await getMpesaPaymentStatus(cart.id)
        if (!active) {
          return
        }

        if (result.status === "captured") {
          setPollPhase("captured")
          void completePaidOrder()
          return
        }

        if (result.status === "failed") {
          setPollPhase("failed")
          return
        }

        if (attempts >= MPESA_MAX_POLL_ATTEMPTS) {
          setPollPhase("timeout")
        }
      } finally {
        inFlight = false
      }
    }

    const timer = setInterval(() => {
      void pollOnce()
    }, MPESA_POLL_INTERVAL_MS)

    return () => {
      active = false
      clearInterval(timer)
    }
  }, [cart.id, completePaidOrder, notReady, pollCycle, pollPhase])

  const handleCheckNow = async () => {
    setCheckingNow(true)
    setErrorMessage(null)
    try {
      const result = await getMpesaPaymentStatus(cart.id)
      if (result.status === "captured") {
        setPollPhase("captured")
        await completePaidOrder()
        return
      }
      if (result.status === "failed") {
        setPollPhase("failed")
        return
      }
      setErrorMessage(
        "We haven't received confirmation from M-Pesa yet. Approve the prompt on your phone, then check again."
      )
    } finally {
      setCheckingNow(false)
    }
  }

  const handleCheckAgain = () => {
    setErrorMessage(null)
    setPollPhase("polling")
    setPollCycle((cycle) => cycle + 1)
  }

  const handleResendPrompt = async () => {
    setResending(true)
    setErrorMessage(null)
    try {
      const result = await resendMpesaPrompt(cart.id)
      if (!result.ok) {
        setErrorMessage(
          formatCustomerError(
            result.error,
            "Could not send a new M-Pesa prompt. Please try again."
          )
        )
        return
      }
      router.refresh()
      setPollPhase("polling")
      setPollCycle((cycle) => cycle + 1)
    } catch (err) {
      setErrorMessage(
        formatCustomerError(
          err,
          "Could not send a new M-Pesa prompt. Please try again."
        )
      )
    } finally {
      setResending(false)
    }
  }

  const busy = checkingNow || resending || placingOrder

  return (
    <div className="flex flex-col gap-y-4">
      <div className="rounded-tile border border-line bg-surface-muted/40 p-4">
        <Text className="txt-medium text-ui-fg-base">
          We sent an M-Pesa prompt to {maskedPhone}. Enter your M-Pesa PIN on
          your phone to pay {formattedTotal}.
        </Text>

        {pollPhase === "polling" && (
          <div className="mt-3 flex items-center gap-x-2 text-small-regular text-ui-fg-subtle">
            <Spinner size="16" aria-hidden="true" />
            <span>Waiting for M-Pesa confirmation…</span>
          </div>
        )}

        {pollPhase === "captured" && (
          <div className="mt-3 flex items-center gap-x-2 text-small-regular text-ui-fg-base">
            <Spinner size="16" aria-hidden="true" />
            <span>M-Pesa confirmed. Completing your order…</span>
          </div>
        )}

        {pollPhase === "failed" && (
          <ErrorMessage
            context="payment"
            error="The M-Pesa payment wasn't completed and you haven't been charged. Check your M-Pesa balance or send a new prompt."
            className="mt-3"
          />
        )}

        {pollPhase === "timeout" && (
          <Text className="mt-3 text-[13px] leading-[19px] text-ink-muted">
            We haven&apos;t received confirmation yet. You won&apos;t be
            charged twice — tap Check again or Send a new prompt.
          </Text>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          disabled={notReady || busy}
          onClick={handleCheckNow}
          size="large"
          isLoading={checkingNow || placingOrder}
          data-testid={dataTestId}
        >
          I&apos;ve paid — check now
        </Button>

        {pollPhase === "timeout" && (
          <Button
            type="button"
            variant="secondary"
            disabled={notReady || busy}
            onClick={handleCheckAgain}
            size="large"
          >
            Check again
          </Button>
        )}

        {(pollPhase === "failed" || pollPhase === "timeout") && (
          <Button
            type="button"
            variant="secondary"
            disabled={notReady || busy}
            isLoading={resending}
            onClick={handleResendPrompt}
            size="large"
          >
            Send a new prompt
          </Button>
        )}
      </div>

      <ErrorMessage
        error={errorMessage}
        context="payment"
        showSupportLink={Boolean(errorMessage)}
        data-testid="mpesa-payment-error-message"
      />
    </div>
  )
}

const StripePaymentButton = ({
  cart,
  notReady,
  "data-testid": dataTestId,
}: {
  cart: HttpTypes.StoreCart
  notReady: boolean
  "data-testid"?: string
}) => {
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const onPaymentCompleted = async () => {
    await placeOrder()
      .catch((err) => {
        setErrorMessage(formatCustomerError(err, undefined, "payment"))
      })
      .finally(() => {
        setSubmitting(false)
      })
  }

  const stripe = useStripe()
  const elements = useElements()
  const { countryCode } = useParams()

  const disabled = !stripe || !elements ? true : false

  const handlePayment = async () => {
    if (!stripe || !elements || !cart) {
      return
    }

    setSubmitting(true)

    await stripe
      .confirmPayment({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}/api/payment-return?cart_id=${cart.id}&country_code=${countryCode}`,
          payment_method_data: {
            billing_details: {
              name:
                cart.billing_address?.first_name +
                " " +
                cart.billing_address?.last_name,
              address: {
                city: cart.billing_address?.city ?? undefined,
                country: cart.billing_address?.country_code ?? undefined,
                line1: cart.billing_address?.address_1 ?? undefined,
                line2: cart.billing_address?.address_2 ?? undefined,
                postal_code: cart.billing_address?.postal_code ?? undefined,
                state: cart.billing_address?.province ?? undefined,
              },
              email: cart.email,
              phone: cart.billing_address?.phone ?? undefined,
            },
          },
        },
        // Only leave the site when the selected method actually requires it, so
        // card payments still complete inline.
        redirect: "if_required",
      })
      .then(({ error, paymentIntent }) => {
        if (error) {
          const pi = error.payment_intent

          if (
            (pi && pi.status === "requires_capture") ||
            (pi && pi.status === "succeeded")
          ) {
            onPaymentCompleted()
            return
          }

          setErrorMessage(getPaymentErrorMessage(error))
          setSubmitting(false)
          return
        }

        if (
          paymentIntent.status === "requires_capture" ||
          paymentIntent.status === "succeeded"
        ) {
          onPaymentCompleted()
          return
        }

        setSubmitting(false)
      })
      .catch((error) => {
        setErrorMessage(getPaymentErrorMessage(error))
        setSubmitting(false)
      })
  }

  return (
    <>
      <Button
        disabled={disabled || notReady}
        onClick={handlePayment}
        size="large"
        isLoading={submitting}
        data-testid={dataTestId}
      >
        Place order
      </Button>
      <ErrorMessage
        error={errorMessage}
        context="payment"
        showSupportLink={Boolean(errorMessage)}
        data-testid="stripe-payment-error-message"
      />
    </>
  )
}

const ManualTestPaymentButton = ({ notReady }: { notReady: boolean }) => {
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const onPaymentCompleted = async () => {
    await placeOrder()
      .catch((err) => {
        setErrorMessage(formatCustomerError(err, undefined, "payment"))
      })
      .finally(() => {
        setSubmitting(false)
      })
  }

  const handlePayment = () => {
    setSubmitting(true)

    onPaymentCompleted()
  }

  return (
    <>
      <Button
        disabled={notReady}
        isLoading={submitting}
        onClick={handlePayment}
        size="large"
        data-testid="submit-order-button"
      >
        Place order
      </Button>
      <ErrorMessage
        error={errorMessage}
        context="payment"
        data-testid="manual-payment-error-message"
      />
    </>
  )
}

export default PaymentButton
