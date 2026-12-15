export type CustomerErrorContext =
  | "checkout"
  | "payment"
  | "cart"
  | "account"
  | "promo"
  | "order"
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

const DUPLICATE_EMAIL_PATTERNS = [
  /identity with email already exists/i,
  /email already exists/i,
  /already registered/i,
]

const RATE_LIMIT_PATTERNS = [
  /too many requests/i,
  /rate limit/i,
  /\b429\b/,
]

const SESSION_EXPIRED_PATTERNS = [
  /jwt expired/i,
  /token expired/i,
  /session expired/i,
  /invalid or expired token/i,
]

const PROMO_PATTERNS = [
  /promotion.*(?:not found|invalid|expired|ineligible|cannot be applied)/i,
  /promo code.*(?:not found|invalid|expired)/i,
  /coupon.*(?:not found|invalid|expired)/i,
  /discount.*(?:not found|invalid|expired)/i,
]

const UPLOAD_PATTERNS = [
  /file too large/i,
  /payload too large/i,
  /unsupported media type/i,
  /invalid image/i,
  /\b413\b/,
]

const DEVELOPER_CART_PATTERNS = [
  /missing variant id/i,
  /missing lineitem id/i,
  /missing cart id/i,
  /no existing cart found/i,
  /no form data found/i,
  /error retrieving or creating cart/i,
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
  promo:
    "That promo code couldn't be applied. Double-check the code or continue without it — your bag is saved.",
  order:
    "We couldn't complete that order request right now. Your order details are safe — please try again or contact us.",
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

  if (RATE_LIMIT_PATTERNS.some((pattern) => pattern.test(message))) {
    return "Too many attempts in a short time. Wait a moment and try again."
  }

  if (UPLOAD_PATTERNS.some((pattern) => pattern.test(message))) {
    return "That photo couldn't be uploaded. Use a JPG, PNG, or WebP image under 8 MB."
  }

  if (INVENTORY_PATTERNS.some((pattern) => pattern.test(message))) {
    return "This size or colour is no longer in stock. Choose another option to continue."
  }

  if (DUPLICATE_EMAIL_PATTERNS.some((pattern) => pattern.test(message))) {
    return "An account with this email already exists. Sign in instead, or use a different email."
  }

  if (SESSION_EXPIRED_PATTERNS.some((pattern) => pattern.test(message))) {
    return "Your session has expired. Sign in again to continue — your bag is saved."
  }

  if (AUTH_PATTERNS.some((pattern) => pattern.test(message))) {
    return "Those sign-in details didn't match. Check your email and password, or reset your password."
  }

  if (
    context === "promo" ||
    PROMO_PATTERNS.some((pattern) => pattern.test(message))
  ) {
    if (
      PROMO_PATTERNS.some((pattern) => pattern.test(message)) ||
      TECHNICAL_ERROR_PATTERNS.some((pattern) => pattern.test(message))
    ) {
      return "That promo code isn't valid or has expired. Double-check the spelling or continue without a code."
    }
  }

  if (DEVELOPER_CART_PATTERNS.some((pattern) => pattern.test(message))) {
    return context === "checkout"
      ? CONTEXT_FALLBACKS.checkout
      : "Select a size and colour, then try adding the item again."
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
