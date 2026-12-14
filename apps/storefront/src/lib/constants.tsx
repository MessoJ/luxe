import { CreditCard, Smartphone } from "lucide-react"
import Bancontact from "@modules/common/icons/bancontact"
import Ideal from "@modules/common/icons/ideal"
import PayPal from "@modules/common/icons/paypal"
import React from "react"

export const LUXE_PAYSTACK_PROVIDER_ID = "pp_luxe-paystack_paystack"
export const LUXE_DARAJA_PROVIDER_ID = "pp_luxe-daraja_daraja"

export type PaymentInfo = {
  title: string
  subtitle?: string
  icon: React.JSX.Element
}

/* Map of payment provider_id to their title, optional subtitle, and icon. */
export const paymentInfoMap: Record<string, PaymentInfo> = {
  pp_stripe_stripe: {
    title: "Credit card",
    icon: <CreditCard size={18} strokeWidth={1.75} />,
  },
  "pp_stripe-ideal_stripe": {
    title: "iDeal",
    icon: <Ideal />,
  },
  "pp_stripe-bancontact_stripe": {
    title: "Bancontact",
    icon: <Bancontact />,
  },
  pp_paypal_paypal: {
    title: "PayPal",
    icon: <PayPal />,
  },
  pp_system_default: {
    title: "Manual Payment",
    icon: <CreditCard size={18} strokeWidth={1.75} />,
  },
  [LUXE_PAYSTACK_PROVIDER_ID]: {
    title: "Paystack card",
    subtitle: "Cards & bank checkout via Paystack",
    icon: <CreditCard size={18} strokeWidth={1.75} />,
  },
  [LUXE_DARAJA_PROVIDER_ID]: {
    title: "M-Pesa",
    subtitle: "STK Push prompt to your Kenyan phone",
    icon: <Smartphone size={18} strokeWidth={1.75} />,
  },
  // Add more payment providers here
}

/*
 * Medusa Payments registers one provider per payment account, with the ID
 * `pp_medusa-payments_{account}`, where `{account}` is the Medusa Cloud payment account ID.
 */
const MEDUSA_PAYMENTS_PREFIX = "pp_medusa-payments_"

const medusaPaymentsInfo: PaymentInfo = {
  title: "Credit card",
  icon: <CreditCard />,
}

/*
 * Adyen registers its provider with the ID `pp_adyen_{id}`, where `{id}` is the ID set in
 * `medusa-config.ts`. Its Drop-in offers cards, Apple Pay, and Google Pay.
 */
const ADYEN_PREFIX = "pp_adyen_"

const adyenInfo: PaymentInfo = {
  title: "Card, Apple Pay, or Google Pay",
  icon: <CreditCard />,
}

export const getPaymentInfo = (providerId?: string): PaymentInfo | undefined => {
  if (!providerId) {
    return undefined
  }

  if (isMedusaPayments(providerId)) {
    return medusaPaymentsInfo
  }

  if (isAdyen(providerId)) {
    return adyenInfo
  }

  return paymentInfoMap[providerId]
}

export const isAdyen = (providerId?: string) => {
  return !!providerId?.startsWith(ADYEN_PREFIX)
}

export const isMedusaPayments = (providerId?: string) => {
  return !!providerId?.startsWith(MEDUSA_PAYMENTS_PREFIX)
}

// Medusa Payments returns the Stripe account that holds the payment, which Stripe.js has to be initialized with.
// It isn't derived from the provider ID, as non-production environments take payments with a sandbox account.
export const getMedusaPaymentsAccount = (paymentSession?: {
  provider_id: string
  data?: Record<string, unknown>
}) => {
  const account = paymentSession?.data?.stripe_account
  return isMedusaPayments(paymentSession?.provider_id) &&
    typeof account === "string"
    ? account
    : undefined
}

// This only checks if it is native stripe or medusa payments for card payments, it ignores the other stripe-based providers
export const isStripeLike = (providerId?: string) => {
  return providerId?.startsWith("pp_stripe_") || isMedusaPayments(providerId)
}

export const isPaypal = (providerId?: string) => {
  return providerId?.startsWith("pp_paypal")
}
export const isManual = (providerId?: string) => {
  return providerId?.startsWith("pp_system_default")
}

// Add currencies that don't need to be divided by 100
export const noDivisionCurrencies = [
  "krw",
  "jpy",
  "vnd",
  "clp",
  "pyg",
  "xaf",
  "xof",
  "bif",
  "djf",
  "gnf",
  "kmf",
  "mga",
  "rwf",
  "xpf",
  "htg",
  "vuv",
  "xag",
  "xdr",
  "xau",
]
