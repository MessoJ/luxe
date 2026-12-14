import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  listSecurityIncidents,
  verifyDeveloperSecurityKey,
} from "../../../../lib/luxe-ai-security"

/**
 * Developer-only audit endpoint for the AI security filtering layer.
 * Explicitly unreachable via Medusa Admin JWTs or Storefront tokens.
 */
export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const headerKey = req.headers["x-luxe-dev-security-key"]

  if (!verifyDeveloperSecurityKey(headerKey)) {
    res.status(403).json({
      error: "Forbidden: valid developer security key required.",
    })
    return
  }

  res.setHeader("Cache-Control", "no-store")
  res.json(listSecurityIncidents())
}
