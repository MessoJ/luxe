export type CustomerErrorContext =
  | "checkout"
  | "payment"
  | "cart"
  | "account"
  | "general"

const TECHNICAL_ERROR_PATTERNS = [
  /minified react error/i,
  /react\.dev\/errors/i,
  /server components render/i,
  /an unknown error occurred/i,
  /awilixresolutionerror/i,
  /failed to fetch/i,
  /fetch failed/i,
  /networkerror/i,
  /network request failed/i,
  /econnrefused/i,
  /econnreset/i,
  /etimedout/i,
  /enotfound/i,
  /unexpected token/i,
  /not valid json/i,
  /syntaxerror/i,
  /typeerror/i,
  /protected by vercel/i,
  /no response received/i,
  /error setting up the request/i,
  /error digest/i,
  /\b(?:status|http|backend returned)\s*:?\s*5\d\d\b/i,
]

const NETWORK_OR_SERVER_PATTERNS = [
  /failed to fetch/i,
  /fetch failed/i,
  /networkerror/i,
  /network request failed/i,
  /econnrefused/i,
  /econnreset/i,
  /etimedout/i,
  /enotfound/i,
  /timed?\s*out/i,
  /protected by vercel/i,
  /no response received/i,
  /unexpected token/i,
  /not valid json/i,
  /\b(?:status|http|backend returned)\s*:?\s*5\d\d\b/i,
]

const INVENTORY_PATTERNS = [
  /insufficient inventory/i,
  /not enough inventory/i,
  /out of stock/i,
  /no longer in stock/i,
  /inventory_quantity/i,
  /does not have the required inventory/i,
]

const AUTH_PATTERNS = [
  /invalid email or password/i,
  /unauthorized/i,
  /invalid credentials/i,
  /wrong password/i,
  /authentication failed/i,
  /\b401\b/,
]

const PAYMENT_PATTERNS = [
  /payment.*(?:failed|declined|cancelled|canceled|incomplete|error)/i,
  /transaction.*(?:failed|declined|cancelled|canceled)/i,
  /daraja|stk\s*push|paystack/i,
]

const CONTEXT_FALLBACKS: Record<CustomerErrorContext, string> = {
  checkout:
    "We couldn't complete this checkout step right now. Your bag and entered details are saved — please try again or return to your bag.",
  payment:
    "Your payment wasn't completed and you haven't been charged. Try again or choose another payment method.",
  cart:
    "We couldn't update your bag right now. Your existing items are still saved — please try again.",
  account:
    "We couldn't complete your account request right now. Nothing was changed — please try again in a moment.",
  general:
    "We couldn't complete that right now. Your bag is safe — please try again or contact us if it keeps happening.",
}

/**
 * Normalizes thrown values into calm, actionable customer-safe copy following
 * outcome + honest cause + reassurance + clear next step (never raw stack/jargon).
 */
export function formatCustomerError(
  cause: unknown,
  fallback?: string,
  context: CustomerErrorContext = "general",
): string {
  const defaultFallback = fallback || CONTEXT_FALLBACKS[context]
  const raw =
    cause instanceof Error
      ? cause.message
      : typeof cause === "string"
        ? cause
        : ""
  const message = raw.trim()

  if (!message) {
    return defaultFallback
  }

  if (INVENTORY_PATTERNS.some((pattern) => pattern.test(message))) {
    return "This size or colour is no longer in stock. Choose another option to continue."
  }

  if (AUTH_PATTERNS.some((pattern) => pattern.test(message))) {
    return "Those sign-in details didn't match. Check your email and password, or reset your password."
  }

  if (
    context === "payment" ||
    PAYMENT_PATTERNS.some((pattern) => pattern.test(message))
  ) {
    if (
      TECHNICAL_ERROR_PATTERNS.some((pattern) => pattern.test(message)) ||
      NETWORK_OR_SERVER_PATTERNS.some((pattern) => pattern.test(message))
    ) {
      return CONTEXT_FALLBACKS.payment
    }
  }

  if (NETWORK_OR_SERVER_PATTERNS.some((pattern) => pattern.test(message))) {
    return "We're having trouble connecting right now. Your bag and details are safe — please try again in a moment."
  }

  if (TECHNICAL_ERROR_PATTERNS.some((pattern) => pattern.test(message))) {
    return defaultFallback
  }

  return message
}
