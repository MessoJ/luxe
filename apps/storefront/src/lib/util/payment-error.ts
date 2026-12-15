import type { StripeError } from "@stripe/stripe-js"

const GENERIC_PAYMENT_ERROR =
  "Your card payment couldn't be completed and you haven't been charged. Try again or choose M-Pesa."

const CARD_CODE_MESSAGES: Record<string, string> = {
  card_declined:
    "Your card was declined and you haven't been charged. Try another card or pay with M-Pesa.",
  insufficient_funds:
    "Your card has insufficient funds and you haven't been charged. Try another card or pay with M-Pesa.",
  expired_card:
    "That card appears to have expired and you haven't been charged. Check the expiry date or use another card.",
  incorrect_cvc:
    "The security code (CVC) didn't match and you haven't been charged. Check the 3 or 4 digits on your card and try again.",
  incorrect_number:
    "That card number doesn't look right and you haven't been charged. Double-check the digits and try again.",
  processing_error:
    "Your bank couldn't process this payment right now and you haven't been charged. Wait a moment and try again, or use M-Pesa.",
  authentication_required:
    "Your bank requires verification before this card can be charged. You haven't been charged — approve the check and try again.",
}

// Only card and validation errors are meant for customers, others describe our setup, so they're logged instead.
export const getPaymentErrorMessage = (error?: Partial<StripeError> | null) => {
  if (!error) {
    return null
  }

  if (error.code && CARD_CODE_MESSAGES[error.code]) {
    return CARD_CODE_MESSAGES[error.code]
  }

  if (
    (error.type === "card_error" || error.type === "validation_error") &&
    error.message
  ) {
    const cleaned = error.message.trim().replace(/\.$/, "")
    return `${cleaned}. You haven't been charged — check your details or try M-Pesa.`
  }

  console.error("Payment failed", error)
  return GENERIC_PAYMENT_ERROR
}
