import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { sendLuxeOrderEmail } from "../lib/luxe-lifecycle-email";
import { dispatchAdminWhatsAppAlert } from "../lib/luxe-whatsapp-alerts";

type ShipmentEmailEvent = {
  order_id: string;
  status: string;
  estimated_delivery_at: string | null;
};

export default async function sendShipmentUpdateEmail({
  event: { data },
  container,
}: SubscriberArgs<ShipmentEmailEvent>): Promise<void> {
  const estimatedDelivery = data.estimated_delivery_at
    ? new Intl.DateTimeFormat("en-KE", { dateStyle: "medium" }).format(
        new Date(data.estimated_delivery_at),
      )
    : "not available";

  await sendLuxeOrderEmail(container, data.order_id, "delivery-update", {
    delivery_stage: data.status.replaceAll("_", " "),
    estimated_delivery: estimatedDelivery,
  });

  try {
    await dispatchAdminWhatsAppAlert(container, {
      event_type: "shipment_exception",
      severity: data.status === "delivered" ? "info" : "action",
      title: `Shipment updated (${data.status.replaceAll("_", " ")})`,
      summary: `Order: ${data.order_id} · ETA: ${estimatedDelivery}`,
      next_action_label: "Open dispatch board",
      next_action_path: "/shipments",
    });
  } catch {
    // Non-blocking WhatsApp notification
  }
}

export const config: SubscriberConfig = {
  event: "luxe.shipment.updated",
};
