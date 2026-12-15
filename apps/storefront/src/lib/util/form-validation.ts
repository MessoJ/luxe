export function validateRequired(value: string, label: string): string | null {
  if (!value.trim()) {
    return `Enter ${label}.`
  }
  return null
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function validateEmail(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) {
    return "Enter your email address."
  }
  if (!EMAIL_PATTERN.test(trimmed)) {
    return "Enter a valid email address, like name@example.com."
  }
  return null
}

export function validateKenyaPhone(
  value: string,
  options?: { required?: boolean },
): string | null {
  const trimmed = value.trim()
  if (!trimmed) {
    return options?.required
      ? "Enter a Kenya mobile number for delivery updates and M-Pesa."
      : null
  }

  const normalized = trimmed.replace(/[\s()-]/g, "")
  if (/^(?:\+?254|0)[17]\d{8}$/.test(normalized)) {
    return null
  }

  return "Enter a valid Kenya mobile number, like 0712 345 678 or +254 712 345 678."
}

export function validatePassword(
  value: string,
  options?: { isSignup?: boolean },
): string | null {
  if (!value) {
    return "Enter your password."
  }
  if (options?.isSignup && value.length < 8) {
    return "Password must be at least 8 characters."
  }
  return null
}

export function validatePromoCode(value: string): string | null {
  if (!value.trim()) {
    return "Enter a promo code before applying."
  }
  return null
}

export function validateOrderId(value: string): string | null {
  if (!value.trim()) {
    return "Enter your order ID (for example, order_01...) to request a transfer."
  }
  return null
}

export function validateCheckoutAddress(
  formData: FormData,
  sameAsBilling: boolean,
): Record<string, string> {
  const errors: Record<string, string> = {}

  const read = (key: string) => {
    const raw = formData.get(key)
    return typeof raw === "string" ? raw : ""
  }

  const firstNameError = validateRequired(
    read("shipping_address.first_name"),
    "your first name",
  )
  if (firstNameError) errors["shipping_address.first_name"] = firstNameError

  const lastNameError = validateRequired(
    read("shipping_address.last_name"),
    "your last name",
  )
  if (lastNameError) errors["shipping_address.last_name"] = lastNameError

  if (!read("shipping_address.city").trim()) {
    errors["shipping_address.city"] =
      "Select a delivery area or town so we can calculate shipping."
  }

  if (!read("shipping_address.address_1").trim()) {
    errors["shipping_address.address_1"] =
      "Enter your street, estate, or building so our rider can find you."
  }

  const emailError = validateEmail(read("email"))
  if (emailError) errors.email = emailError

  const phoneError = validateKenyaPhone(read("shipping_address.phone"), {
    required: true,
  })
  if (phoneError) errors["shipping_address.phone"] = phoneError

  if (!sameAsBilling) {
    const billingFirst = validateRequired(
      read("billing_address.first_name"),
      "your billing first name",
    )
    if (billingFirst) errors["billing_address.first_name"] = billingFirst

    const billingLast = validateRequired(
      read("billing_address.last_name"),
      "your billing last name",
    )
    if (billingLast) errors["billing_address.last_name"] = billingLast

    const billingStreet = validateRequired(
      read("billing_address.address_1"),
      "your billing street address",
    )
    if (billingStreet) errors["billing_address.address_1"] = billingStreet

    const billingPostal = validateRequired(
      read("billing_address.postal_code"),
      "your billing postal code",
    )
    if (billingPostal) errors["billing_address.postal_code"] = billingPostal

    const billingPhone = read("billing_address.phone")
    if (billingPhone.trim()) {
      const phoneValidation = validateKenyaPhone(billingPhone, { required: false })
      if (phoneValidation) errors["billing_address.phone"] = phoneValidation
    }
  }

  return errors
}

export function validateCustomerAddressForm(
  formData: FormData,
): Record<string, string> {
  const errors: Record<string, string> = {}

  const read = (key: string) => {
    const raw = formData.get(key)
    return typeof raw === "string" ? raw : ""
  }

  const firstName = validateRequired(read("first_name"), "your first name")
  if (firstName) errors.first_name = firstName

  const lastName = validateRequired(read("last_name"), "your last name")
  if (lastName) errors.last_name = lastName

  const address1 = validateRequired(
    read("address_1"),
    "your street, estate, or building",
  )
  if (address1) errors.address_1 = address1

  const postalCode = validateRequired(read("postal_code"), "a postal code")
  if (postalCode) errors.postal_code = postalCode

  const city = validateRequired(read("city"), "your city or town")
  if (city) errors.city = city

  const phone = validateKenyaPhone(read("phone"), { required: false })
  if (phone) errors.phone = phone

  return errors
}
