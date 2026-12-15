import assert from "node:assert/strict"
import test from "node:test"
import { formatCustomerError } from "../src/lib/util/checkout-error.ts"
import { getPaymentErrorMessage } from "../src/lib/util/payment-error.ts"
import {
  validateCheckoutAddress,
  validateCustomerAddressForm,
  validateEmail,
  validateKenyaPhone,
  validateOrderId,
  validatePassword,
  validatePromoCode,
} from "../src/lib/util/form-validation.ts"

test("formatCustomerError handles inventory, auth, duplicate email, rate limits, session, and upload errors", () => {
  assert.match(
    formatCustomerError("Insufficient inventory for variant"),
    /no longer in stock/i,
  )
  assert.match(
    formatCustomerError("Invalid email or password"),
    /didn't match/i,
  )
  assert.match(
    formatCustomerError("Identity with email already exists"),
    /already exists/i,
  )
  assert.match(
    formatCustomerError("429 Too Many Requests"),
    /Wait a moment and try again/i,
  )
  assert.match(
    formatCustomerError("JWT expired"),
    /session has expired/i,
  )
  assert.match(
    formatCustomerError("413 Payload Too Large"),
    /JPG, PNG, or WebP/i,
  )
  assert.match(
    formatCustomerError("Promotion code XYZ is invalid", undefined, "promo"),
    /isn't valid or has expired/i,
  )
  assert.match(
    formatCustomerError("Missing variant ID when adding to cart", undefined, "cart"),
    /Select a size and colour/i,
  )
  assert.match(
    formatCustomerError("fetch failed", undefined, "payment"),
    /haven't been charged/i,
  )
})

test("getPaymentErrorMessage always reassures user was not charged", () => {
  const declined = getPaymentErrorMessage({
    type: "card_error",
    code: "card_declined",
    message: "Your card was declined.",
  })
  assert.match(declined ?? "", /haven't been charged/i)

  const cvc = getPaymentErrorMessage({
    type: "validation_error",
    code: "incorrect_cvc",
    message: "CVC incorrect.",
  })
  assert.match(cvc ?? "", /haven't been charged/i)

  const apiErr = getPaymentErrorMessage({
    type: "api_error",
    message: "Internal stripe error",
  })
  assert.match(apiErr ?? "", /haven't been charged/i)
  assert.doesNotMatch(apiErr ?? "", /Internal stripe error/i)
})

test("form-validation checks email, Kenya phone, password, promo code, and order ID", () => {
  assert.equal(validateEmail("shopper@luxe.co.ke"), null)
  assert.ok(validateEmail("not-an-email"))
  assert.ok(validateEmail(""))

  assert.equal(validateKenyaPhone("0712 345 678", { required: true }), null)
  assert.equal(validateKenyaPhone("+254712345678", { required: true }), null)
  assert.equal(validateKenyaPhone("0110 123 456", { required: true }), null)
  assert.equal(validateKenyaPhone("", { required: false }), null)
  assert.ok(validateKenyaPhone("", { required: true }))
  assert.ok(validateKenyaPhone("12345", { required: true }))

  assert.equal(validatePassword("secret", { isSignup: false }), null)
  assert.ok(validatePassword("short", { isSignup: true }))
  assert.equal(validatePassword("longenough1", { isSignup: true }), null)

  assert.ok(validatePromoCode("   "))
  assert.equal(validatePromoCode("WELCOME10"), null)

  assert.ok(validateOrderId(""))
  assert.equal(validateOrderId("order_01ABC"), null)
})

test("validateCheckoutAddress catches missing fields and validates billing when separate", () => {
  const empty = new FormData()
  const missingErrors = validateCheckoutAddress(empty, true)
  assert.ok(missingErrors["shipping_address.first_name"])
  assert.ok(missingErrors["shipping_address.last_name"])
  assert.ok(missingErrors["shipping_address.city"])
  assert.ok(missingErrors["shipping_address.address_1"])
  assert.ok(missingErrors.email)
  assert.ok(missingErrors["shipping_address.phone"])

  const validSame = new FormData()
  validSame.set("shipping_address.first_name", "Amina")
  validSame.set("shipping_address.last_name", "Ochieng")
  validSame.set("shipping_address.city", "Nairobi")
  validSame.set("shipping_address.address_1", "Kilimani, Yaya Close")
  validSame.set("email", "amina@example.com")
  validSame.set("shipping_address.phone", "0712345678")
  assert.deepEqual(validateCheckoutAddress(validSame, true), {})

  const separateErrors = validateCheckoutAddress(validSame, false)
  assert.ok(separateErrors["billing_address.first_name"])
  assert.ok(separateErrors["billing_address.postal_code"])
})

test("validateCustomerAddressForm catches missing required address fields and invalid phone", () => {
  const form = new FormData()
  form.set("first_name", "Amina")
  form.set("last_name", "Ochieng")
  form.set("address_1", "Kileleshwa")
  form.set("postal_code", "00100")
  form.set("city", "Nairobi")
  form.set("phone", "invalid")
  const errors = validateCustomerAddressForm(form)
  assert.ok(errors.phone)
  assert.equal(errors.first_name, undefined)
})
