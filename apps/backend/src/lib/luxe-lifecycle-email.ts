import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import type { DiscreetEmailTemplateName } from "../modules/luxe-resend/templates";

export async function sendLuxeOrderEmail(
  container: MedusaContainer,
  orderId: string,
  template: DiscreetEmailTemplateName,
  data: Record<string, string>,
): Promise<void> {
  // Local environments may intentionally omit the verified sender address.
  // The Notification Module is registered only when both values are present.
  if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM_EMAIL) {
    return;
  }

  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data: orders } = await query.graph({
    entity: "order",
    fields: ["id", "display_id", "email"],
    filters: { id: orderId },
  });
  const order = orders[0] as
    | {
        id: string;
        display_id: string | number | null;
        email: string | null;
      }
    | undefined;

  if (!order?.email) {
    return;
  }

  const notification = container.resolve(Modules.NOTIFICATION);
  await notification.createNotifications({
    to: order.email,
    channel: "email",
    template,
    resource_id: order.id,
    resource_type: "order",
    data: {
      order_number: String(order.display_id ?? ""),
      ...data,
    },
  });
}
