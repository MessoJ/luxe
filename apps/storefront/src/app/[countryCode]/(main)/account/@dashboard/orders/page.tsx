import { Metadata } from "next"

import { listOrders } from "@lib/data/orders"
import OrderOverview from "@modules/account/components/order-overview"
import TransferRequestForm from "@modules/account/components/transfer-request-form"
import { notFound } from "next/navigation"

export const metadata: Metadata = {
  title: "Orders",
  description: "Overview of your previous orders.",
}

export default async function Orders() {
  const orders = await listOrders()

  if (!orders) {
    notFound()
  }

  return (
    <div className="w-full space-y-6" data-testid="orders-page-wrapper">
      <div className="space-y-1.5 border-b border-line pb-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
          Order history
        </p>
        <h1 className="font-serif text-[28px] font-normal leading-8 text-ink">
          Orders
        </h1>
        <p className="text-[14px] leading-[20px] text-ink-muted">
          Track active deliveries, check payment status, and initiate returns or
          size exchanges.
        </p>
      </div>
      <div className="space-y-6">
        <OrderOverview orders={orders} />
        <TransferRequestForm />
      </div>
    </div>
  )
}
