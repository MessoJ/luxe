import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import type { MedusaContainer } from "@medusajs/framework/types"
import { sendLuxeOrderEmail } from "../lib/luxe-lifecycle-email"
import { dispatchAdminWhatsAppAlert } from "../lib/luxe-whatsapp-alerts"

type PaymentEvent = { id: string }
type PaymentLifecycleEvent = "payment.captured" | "payment.refunded"

export async function sendPaymentUpdatedEmail(
  eventName: PaymentLifecycleEvent,
  paymentId: string,
  container: MedusaContainer,
): Promise<void> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: payments } = await query.graph({
    entity: "payment",
    fields: ["id", "payment_collection.id", "payment_collection.order.id"],
    filters: { id: paymentId },
  })

  const orderIds = [
    ...new Set(
      payments.flatMap((payment) => {
        const order = payment.payment_collection?.order
        return order ? [order.id] : []
      }),
    ),
  ]

  const paymentStatus =
    eventName === "payment.captured" ? "confirmed" : "refunded"

  await Promise.all(
    orderIds.map((orderId) =>
      sendLuxeOrderEmail(container, orderId, "payment-update", {
        payment_status: paymentStatus,
      }),
    ),
  )

  try {
    const firstOrderId = orderIds[0]
    const { data: paymentAmounts } = await query.graph({
      entity: "payment",
      fields: ["id", "amount", "currency_code"],
      filters: { id: paymentId },
    })
    const primaryPayment = paymentAmounts?.[0]
    await dispatchAdminWhatsAppAlert(container, {
      event_type: "payment_issue",
      severity: eventName === "payment.refunded" ? "urgent" : "info",
      title:
        eventName === "payment.captured"
          ? `Payment confirmed (${paymentId})`
          : `Payment refunded (${paymentId})`,
      summary: `Amount: ${String(primaryPayment?.currency_code || "KES").toUpperCase()} ${Number(primaryPayment?.amount ?? 0).toLocaleString("en-KE")}${firstOrderId ? ` · Order ${firstOrderId}` : ""}`,
      next_action_label: "Review payment ledger",
      next_action_path: "/luxe-payments",
    })
  } catch {
    // Non-blocking WhatsApp notification
  }
}

export default async function paymentUpdatedEmail({
  event: { name, data },
  container,
}: SubscriberArgs<PaymentEvent>): Promise<void> {
  if (name !== "payment.captured" && name !== "payment.refunded") {
    return
  }

  await sendPaymentUpdatedEmail(name, data.id, container)
}

export const config: SubscriberConfig = {
  event: ["payment.captured", "payment.refunded"],
}
