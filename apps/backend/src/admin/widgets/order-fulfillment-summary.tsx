import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminOrder, DetailWidgetProps } from "@medusajs/framework/types"
import { Container, Heading } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { sdk } from "../lib/sdk"
import { LuxeWordmark } from "../components/luxe-wordmark"
import {
  formatDiscreetPackaging,
  formatShippingMethods,
} from "../lib/order-fulfillment-summary-data"

const OrderFulfillmentSummary = ({
  data: order,
}: DetailWidgetProps<AdminOrder>) => {
  const orderQuery = useQuery({
    queryKey: ["luxe-admin-order-fulfillment", order.id],
    queryFn: () =>
      sdk.admin.order.retrieve(order.id, {
        fields: "id,metadata,shipping_methods.id,shipping_methods.name",
      }),
  })

  const orderDetails = orderQuery.data?.order
  const discreetPackaging = orderDetails?.metadata?.discreet_packaging
  const shippingMethod = formatShippingMethods(orderDetails?.shipping_methods)

  return (
    <Container data-testid="order-fulfillment-summary" className="divide-y p-0">
      <div className="px-6 py-4">
        <LuxeWordmark />
        <Heading level="h2">Packing and delivery</Heading>
      </div>
      <div className="grid gap-3 px-6 py-4 text-ui-fg-subtle">
        {orderQuery.isPending ? (
          <p>Loading order details...</p>
        ) : orderQuery.isError ? (
          <p role="alert">Unable to load packing and delivery details.</p>
        ) : (
          <>
            <p>
              <span className="font-medium text-ui-fg-base">
                Discreet packaging:
              </span>{" "}
              {formatDiscreetPackaging(discreetPackaging)}
            </p>
            <p>
              <span className="font-medium text-ui-fg-base">
                Shipping method:
              </span>{" "}
              {shippingMethod}
            </p>
          </>
        )}
      </div>
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "order.details",
})

export default OrderFulfillmentSummary
