import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { sendLuxeOrderEmail } from "../lib/luxe-lifecycle-email";
import { dispatchAdminWhatsAppAlert } from "../lib/luxe-whatsapp-alerts";

export default async function sendOrderPlacedEmail({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>): Promise<void> {
  await sendLuxeOrderEmail(container, data.id, "order-placed", {});

  try {
    const query = container.resolve(ContainerRegistrationKeys.QUERY);
    const { data: orders } = await query.graph({
      entity: "order",
      fields: ["id", "display_id", "total", "currency_code", "email"],
      filters: { id: data.id },
    });
    const order = orders[0];
    const totalFormatted = order?.total != null
      ? `${String(order.currency_code || "KES").toUpperCase()} ${Number(order.total).toLocaleString("en-KE")}`
      : "KES order";

    await dispatchAdminWhatsAppAlert(container, {
      event_type: "order_placed",
      severity: "action",
      title: `New order #${order?.display_id ?? data.id} placed`,
      summary: `Total: ${totalFormatted}${order?.email ? ` · Customer: ${order.email}` : ""}`,
      next_action_label: "Prepare & dispatch parcel",
      next_action_path: `/orders/${data.id}`,
    });
  } catch {
    // Non-blocking WhatsApp notification
  }
}

export const config: SubscriberConfig = {
  event: "order.placed",
};
