import { Heading } from "@modules/common/components/ui"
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
          className="flex h-full w-full max-w-4xl flex-col gap-4 rounded-card border border-line bg-surface px-4 py-6 shadow-card md:px-8 md:py-10"
          data-testid="order-complete-container"
        >
          <Heading
            level="h1"
            className="mb-4 flex flex-col gap-y-3 text-[28px] leading-8 font-bold text-ink"
          >
            <span>Thank you!</span>
            <span>Your order was placed successfully.</span>
          </Heading>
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
