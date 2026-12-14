import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { courierWebhookSchema } from "../../../../modules/luxe-order-tracking/validation"
import { isCourierProvider } from "../../../../modules/luxe-order-tracking/webhook"
import { updateOrderShipmentWorkflow } from "../../../../workflows/luxe-order-tracking"

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const provider = req.params.provider
  if (!isCourierProvider(provider)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Unsupported courier webhook provider.",
    )
  }

  const parsed = courierWebhookSchema.safeParse(req.body)
  if (!parsed.success) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      parsed.error.message,
    )
  }

  const { result } = await updateOrderShipmentWorkflow(req.scope).run({
    input: {
      order_id: parsed.data.order_id,
      status: parsed.data.status,
      courier: parsed.data.courier,
      estimated_delivery_at: parsed.data.estimated_delivery_at,
      source: provider,
      event_id: parsed.data.event_id,
    },
  })
  res.json({ shipment: result.shipment })
}
