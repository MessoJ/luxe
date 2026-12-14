import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { sendLuxeOrderEmail } from "../lib/luxe-lifecycle-email";
import { dispatchAdminWhatsAppAlert } from "../lib/luxe-whatsapp-alerts";

export default async function sendReturnRequestedEmail({
  event: { data },
  container,
}: SubscriberArgs<{ order_id: string; return_id: string }>): Promise<void> {
  await sendLuxeOrderEmail(container, data.order_id, "return-received", {});

  try {
    await dispatchAdminWhatsAppAlert(container, {
      event_type: "return_requested",
      severity: "urgent",
      title: `Return requested on order ${data.order_id}`,
      summary: `Return ID: ${data.return_id}. Review sealed intimate hygiene eligibility before authorizing collection.`,
      next_action_label: "Inspect & approve return",
      next_action_path: "/luxe-returns",
    });
  } catch {
    // Non-blocking WhatsApp notification
  }
}

export const config: SubscriberConfig = {
  event: "order.return_requested",
};
