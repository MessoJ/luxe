import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminOrder, DetailWidgetProps } from "@medusajs/framework/types"
import { Badge, Container, Heading } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { sdk } from "../lib/sdk"
import { LuxeWordmark } from "../components/luxe-wordmark"

const providerNames: Record<string, string> = {
  "pp_luxe-daraja_daraja": "M-Pesa",
  "pp_luxe-paystack_paystack": "Card",
}

const OrderPaymentSummary = ({
  data: order,
}: DetailWidgetProps<AdminOrder>) => {
  const paymentQuery = useQuery({
    queryKey: ["luxe-order-payment", order.id],
    queryFn: () =>
      sdk.admin.order.retrieve(order.id, {
        fields:
          "id,payment_collections.payments.id,payment_collections.payments.provider_id,payment_collections.payments.currency_code,payment_collections.payments.amount,payment_collections.payments.captured_at",
      }),
  })

  const payments =
    paymentQuery.data?.order.payment_collections?.flatMap(
      (collection) => collection.payments ?? [],
    ) ?? []

  return (
    <Container
      className="divide-y p-0"
      data-testid="luxe-order-payment-summary"
    >
      <div className="px-6 py-4">
        <LuxeWordmark />
        <Heading level="h2">Payment</Heading>
      </div>
      <div className="space-y-3 px-6 py-4">
        {paymentQuery.isPending ? (
          <p className="text-ui-fg-subtle">Loading payment details…</p>
        ) : paymentQuery.isError ? (
          <p role="alert">Could not load payment details.</p>
        ) : payments.length ? (
          payments.map((payment) => (
            <div
              className="flex flex-wrap items-center justify-between gap-3"
              key={payment.id}
            >
              <div>
                <p className="font-medium">
                  {providerNames[payment.provider_id ?? ""] ?? "Payment"}
                </p>
                <p className="text-sm text-ui-fg-subtle">
                  {payment.currency_code?.toUpperCase()} {payment.amount}
                </p>
              </div>
              <Badge color={payment.captured_at ? "green" : "orange"}>
                {payment.captured_at ? "Captured" : "Authorized"}
              </Badge>
            </div>
          ))
        ) : (
          <p className="text-ui-fg-subtle">
            No completed payment is attached to this order.
          </p>
        )}
      </div>
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "order.details" })

export default OrderPaymentSummary
