import assert from "node:assert/strict"
import test from "node:test"
import { formatCustomerError } from "../src/lib/util/checkout-error.ts"

test("replaces Minified React error #441 with customer-safe fallback", () => {
  const err = new Error(
    "Minified React error #441; visit https://react.dev/errors/441 for the full message or use the non-minified dev environment for full errors and additional helpful warnings.",
  )
  assert.equal(
    formatCustomerError(err, "Could not calculate delivery prices."),
    "Could not calculate delivery prices.",
  )
})

test("replaces Next.js Server Components render redaction message", () => {
  const err = new Error(
    "An error occurred in the Server Components render. The specific message is omitted in production builds.",
  )
  assert.equal(formatCustomerError(err), "Something went wrong. Please try again.")
})

test("replaces generic unknown error and Awilix errors", () => {
  assert.equal(
    formatCustomerError(new Error("An unknown error occurred.")),
    "Something went wrong. Please try again.",
  )
  assert.equal(
    formatCustomerError("AwilixResolutionError: Could not resolve 'resolve'."),
    "Something went wrong. Please try again.",
  )
})

test("handles non-Error or empty values cleanly", () => {
  assert.equal(formatCustomerError(null), "Something went wrong. Please try again.")
  assert.equal(formatCustomerError(""), "Something went wrong. Please try again.")
  assert.equal(formatCustomerError({ code: 500 }), "Something went wrong. Please try again.")
})

test("preserves real domain validation messages", () => {
  assert.equal(
    formatCustomerError(new Error("Enter a valid Pick-Up Mtaani agent")),
    "Enter a valid Pick-Up Mtaani agent",
  )
  assert.equal(
    formatCustomerError("Choose a Pick-Up Mtaani agent before continuing."),
    "Choose a Pick-Up Mtaani agent before continuing.",
  )
})
