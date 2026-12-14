import { Heading } from "@modules/common/components/ui"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { ArrowUpRight, CheckCircle2, PackageCheck, ShieldCheck } from "lucide-react"
import { cookies as nextCookies } from "next/headers"

import CartTotals from "@modules/common/components/cart-totals"
import Help from "@modules/order/components/help"
import Items from "@modules/order/components/items"
import OnboardingCta from "@modules/order/components/onboarding-cta"
import OrderDetails from "@modules/order/components/order-details"
import ShippingDetails from "@modules/order/components/shipping-details"
import PaymentDetails from "@modules/order/components/payment-details"
import MarketingEventTrigger from "@modules/marketing/components/marketing-event-trigger"
import { HttpTypes } from "@medusajs/types"

type OrderCompletedTemplateProps = {
  order: HttpTypes.StoreOrder
}

export default async function OrderCompletedTemplate({
  order,
}: OrderCompletedTemplateProps) {
  const cookies = await nextCookies()

  const isOnboarding = cookies.get("_medusa_onboarding")?.value === "true"
  const orderMetadata =
    order.metadata && typeof order.metadata === "object"
      ? (order.metadata as Record<string, unknown>)
      : {}
  const sharedPurchaseEventId =
    typeof orderMetadata.luxe_purchase_event_id === "string" &&
    orderMetadata.luxe_purchase_event_id.length > 0
      ? orderMetadata.luxe_purchase_event_id
      : `purchase-${order.id}`

  return (
    <div className="min-h-[calc(100vh-64px)] bg-canvas py-6 md:py-10">
      <MarketingEventTrigger
        name="Purchase"
        eventId={sharedPurchaseEventId}
        valueKes={Number(order.total ?? 0) || 0}
        currency={order.currency_code?.toUpperCase() || "KES"}
        items={(order.items ?? [])
          .filter((item) => Boolean(item.product_id))
          .map((item) => ({
            product_id: item.product_id!,
            quantity: item.quantity || 1,
            price_kes: Number(item.unit_price ?? 0) || 0,
          }))}
      />
      <div className="content-container flex h-full w-full max-w-4xl flex-col items-center justify-center gap-y-6">
        {isOnboarding && <OnboardingCta orderId={order.id} />}
        <div
          className="flex h-full w-full max-w-4xl flex-col gap-5 rounded-card border border-line bg-surface px-4 py-6 shadow-card md:px-8 md:py-10"
          data-testid="order-complete-container"
        >
          <div className="flex flex-col gap-3 border-b border-line pb-5">
            <div className="inline-flex w-fit items-center gap-2 rounded-pill border border-success/30 bg-success-soft px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-success">
              <CheckCircle2 size={14} aria-hidden="true" />
              <span>Order confirmed</span>
            </div>
            <Heading
              level="h1"
              className="font-serif text-[28px] leading-[34px] font-normal text-ink md:text-[34px] md:leading-[40px]"
            >
              Thank you — your order is confirmed
            </Heading>
            <p className="text-[14px] leading-[21px] text-ink-muted">
              Your order was placed successfully. We&apos;ve sent a discreet
              confirmation to your email.
            </p>
            <div className="flex items-start gap-2.5 rounded-tile border border-line bg-canvas px-4 py-3 text-[13px] leading-[19px] text-ink">
              <ShieldCheck
                size={16}
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-success"
              />
              <span>
                Discreet packaging guaranteed — plain, unbranded parcel with no
                product names on the outside or in your confirmation email.
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-3">
              {[
                { step: "1. Order received", note: "Payment & items verified" },
                { step: "2. Packed discreetly", note: "Plain outer wrap & seal" },
                { step: "3. Delivery updates", note: "Live rider & agent tracking" },
              ].map((item) => (
                <div
                  key={item.step}
                  className="rounded-tile border border-line bg-canvas/70 px-3.5 py-2.5"
                >
                  <p className="text-[12px] font-semibold text-ink">
                    {item.step}
                  </p>
                  <p className="mt-0.5 text-[11px] text-ink-muted">
                    {item.note}
                  </p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <LocalizedClientLink
                href="/track"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-pill bg-ink px-6 text-[13px] font-medium text-surface transition-opacity hover:opacity-90"
              >
                <PackageCheck size={15} aria-hidden="true" />
                <span>Track your order</span>
              </LocalizedClientLink>
              <LocalizedClientLink
                href="/store"
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-pill border border-line bg-canvas px-5 text-[13px] font-medium text-ink transition-colors hover:bg-elevated"
              >
                <span>Continue shopping</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </LocalizedClientLink>
            </div>
          </div>
          <OrderDetails order={order} />
          <Heading level="h2" className="flex flex-row text-xl-semi">
            Summary
          </Heading>
          <Items order={order} />
          <CartTotals totals={order} />
          <ShippingDetails order={order} />
          <PaymentDetails order={order} />
          <Help />
        </div>
      </div>
    </div>
  )
}
