const TECHNICAL_ERROR_PATTERNS = [
  /minified react error/i,
  /react\.dev\/errors/i,
  /server components render/i,
  /an unknown error occurred/i,
  /awilixresolutionerror/i,
]

/**
 * Normalizes thrown values into a customer-safe message, stripping minified React
 * and Next.js Server Component error strings while keeping validation errors.
 */
export function formatCustomerError(
  cause: unknown,
  fallback = "Something went wrong. Please try again.",
): string {
  const raw =
    cause instanceof Error
      ? cause.message
      : typeof cause === "string"
        ? cause
        : ""
  const message = raw.trim()

  if (!message) {
    return fallback
  }

  if (TECHNICAL_ERROR_PATTERNS.some((pattern) => pattern.test(message))) {
    return fallback
  }

  return message
}
