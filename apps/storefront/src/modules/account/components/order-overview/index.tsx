"use client"

import { Button } from "@modules/common/components/ui"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Package } from "lucide-react"
import OrderCard from "../order-card"

const OrderOverview = ({ orders }: { orders: HttpTypes.StoreOrder[] }) => {
  if (orders?.length) {
    return (
      <div className="flex w-full flex-col gap-y-4">
        {orders.map((o) => (
          <OrderCard key={o.id} order={o} />
        ))}
      </div>
    )
  }

  return (
    <div
      className="flex w-full flex-col items-center gap-y-3 rounded-card border border-dashed border-line bg-canvas p-8 text-center"
      data-testid="no-orders-container"
    >
      <span className="flex size-12 items-center justify-center rounded-pill border border-line bg-surface text-ink">
        <Package size={20} aria-hidden="true" />
      </span>
      <h2 className="font-serif text-[22px] font-normal leading-7 text-ink">
        No orders yet
      </h2>
      <p className="max-w-sm text-[14px] leading-[20px] text-ink-muted">
        Once you check out with M-Pesa or card, your parcels and live tracking
        will appear here.
      </p>
      <div className="pt-2">
        <LocalizedClientLink href="/store" passHref>
          <Button
            className="h-11 rounded-pill px-6"
            data-testid="continue-shopping-button"
          >
            Continue shopping
          </Button>
        </LocalizedClientLink>
      </div>
    </div>
  )
}

export default OrderOverview
