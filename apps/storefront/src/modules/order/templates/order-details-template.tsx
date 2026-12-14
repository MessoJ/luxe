"use client"

import { XMark } from "@medusajs/icons"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Help from "@modules/order/components/help"
import Items from "@modules/order/components/items"
import OrderDetails from "@modules/order/components/order-details"
import OrderSummary from "@modules/order/components/order-summary"
import ShippingDetails from "@modules/order/components/shipping-details"
import OrderTracking from "@modules/order/components/tracking"
import OrderReturns from "@modules/order/components/returns"
import React from "react"
import type { OrderShipment } from "@lib/data/orders"

type OrderDetailsTemplateProps = {
  order: HttpTypes.StoreOrder
  shipment: OrderShipment | null
  trackingError?: string
  returnShippingOptions: {
    id: string
    name: string
    amount?: number | null
    currency_code?: string
  }[]
  returnOptionsError?: string
}

const OrderDetailsTemplate: React.FC<OrderDetailsTemplateProps> = ({
  order,
  shipment,
  trackingError,
  returnShippingOptions,
  returnOptionsError,
}) => {
  const deliveredAt =
    shipment?.events.milestones
      .filter((milestone) => milestone.status === "delivered")
      .at(-1)?.occurred_at ?? null

  return (
    <div className="flex flex-col justify-center gap-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
        <h1 className="font-serif text-[28px] font-normal leading-8 text-ink">
          Order details
        </h1>
        <LocalizedClientLink
          href="/account/orders"
          className="inline-flex h-9 items-center gap-1.5 rounded-pill border border-line bg-canvas px-3.5 text-[12px] font-medium text-ink transition-colors hover:bg-elevated"
          data-testid="back-to-overview-button"
        >
          <XMark /> Back to orders
        </LocalizedClientLink>
      </div>
      <div
        className="flex h-full w-full flex-col gap-5 bg-surface"
        data-testid="order-details-container"
      >
        <OrderDetails order={order} showStatus />
        <OrderTracking order={order} shipment={shipment} error={trackingError} />
        <OrderReturns
          order={order}
          options={returnShippingOptions}
          deliveredAt={deliveredAt}
          error={returnOptionsError}
        />
        <Items order={order} />
        <ShippingDetails order={order} />
        <OrderSummary order={order} />
        <Help />
      </div>
    </div>
  )
}

export default OrderDetailsTemplate
