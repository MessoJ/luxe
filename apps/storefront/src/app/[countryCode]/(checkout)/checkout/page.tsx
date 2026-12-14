import { retrieveCart } from "@lib/data/cart"
import { retrieveCustomer } from "@lib/data/customer"
import CheckoutProgress from "@modules/checkout/components/checkout-progress"
import PaymentWrapper from "@modules/checkout/components/payment-wrapper"
import CheckoutForm from "@modules/checkout/templates/checkout-form"
import CheckoutSummary from "@modules/checkout/templates/checkout-summary"
import { Metadata } from "next"
import { notFound } from "next/navigation"

export const metadata: Metadata = {
  title: "Checkout",
}

export default async function Checkout({
  params,
}: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await params
  const cart = await retrieveCart()

  if (!cart) {
    return notFound()
  }

  const customer = await retrieveCustomer()

  return (
    <div className="content-container py-6 small:py-10">
      <CheckoutProgress cart={cart} />
      <div className="grid grid-cols-1 gap-6 small:grid-cols-[minmax(0,1fr)_400px] small:items-start small:gap-x-10 medium:grid-cols-[minmax(0,1fr)_420px] medium:gap-x-14">
        <div className="order-2 small:order-1">
          <PaymentWrapper cart={cart}>
            <CheckoutForm cart={cart} customer={customer} />
          </PaymentWrapper>
        </div>
        <aside className="order-1 small:order-2 small:sticky small:top-24">
          <CheckoutSummary cart={cart} countryCode={countryCode} />
        </aside>
      </div>
    </div>
  )
}
