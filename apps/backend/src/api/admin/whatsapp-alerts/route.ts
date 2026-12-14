import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  getStorefrontSettingsSafe,
  isWhatsAppCloudConfigured,
  listWhatsAppAlertLog,
} from "../../../lib/luxe-whatsapp-alerts"

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const [settings, alerts] = await Promise.all([
    getStorefrontSettingsSafe(req.scope),
    listWhatsAppAlertLog(req.scope),
  ])

  res.json({
    cloud_api_configured: isWhatsAppCloudConfigured(),
    whatsapp_concierge: settings.whatsapp_concierge,
    whatsapp_admin_alerts: settings.whatsapp_admin_alerts,
    alerts,
  })
}
