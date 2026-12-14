import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { dispatchAdminWhatsAppAlert } from "../../../../lib/luxe-whatsapp-alerts"

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const entry = await dispatchAdminWhatsAppAlert(req.scope, {
    event_type: "test",
    severity: "action",
    title: "Test operational alert",
    summary:
      "Manual WhatsApp alert verification triggered from Luxe & Lace Admin.",
    next_action_label: "Inspect dispatch queue",
    next_action_path: "/shipments",
    force: true,
  })

  res.status(201).json({ alert: entry })
}
