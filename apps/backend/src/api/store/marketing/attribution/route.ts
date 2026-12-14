import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"

const AttributionBodySchema = z.object({
  cart_id: z.string().min(1),
  consent_analytics: z.boolean().default(false),
  consent_advertising: z.boolean().default(false),
  purchase_event_id: z.string().min(4).max(120).optional(),
  attribution: z
    .object({
      utm_source: z.string().max(120).nullable().optional(),
      utm_medium: z.string().max(120).nullable().optional(),
      utm_campaign: z.string().max(160).nullable().optional(),
      utm_content: z.string().max(160).nullable().optional(),
      utm_term: z.string().max(160).nullable().optional(),
      fbclid: z.string().max(200).nullable().optional(),
      ttclid: z.string().max(200).nullable().optional(),
      gclid: z.string().max(200).nullable().optional(),
    })
    .optional(),
})

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const parsed = AttributionBodySchema.safeParse(req.body)
  if (!parsed.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, parsed.error.message)
  }

  const cartModule = req.scope.resolve(Modules.CART)
  const cart = await cartModule.retrieveCart(parsed.data.cart_id)
  if (!cart) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Cart "${parsed.data.cart_id}" was not found.`,
    )
  }

  const existingMetadata =
    cart.metadata &&
    typeof cart.metadata === "object" &&
    !Array.isArray(cart.metadata)
      ? { ...(cart.metadata as Record<string, unknown>) }
      : {}

  const allowCapture =
    parsed.data.consent_analytics || parsed.data.consent_advertising

  if (allowCapture) {
    existingMetadata.attribution = {
      consent_analytics: parsed.data.consent_analytics,
      consent_advertising: parsed.data.consent_advertising,
      utm_source: parsed.data.attribution?.utm_source ?? null,
      utm_medium: parsed.data.attribution?.utm_medium ?? null,
      utm_campaign: parsed.data.attribution?.utm_campaign ?? null,
      utm_content: parsed.data.attribution?.utm_content ?? null,
      utm_term: parsed.data.attribution?.utm_term ?? null,
      fbclid: parsed.data.consent_advertising
        ? (parsed.data.attribution?.fbclid ?? null)
        : null,
      ttclid: parsed.data.consent_advertising
        ? (parsed.data.attribution?.ttclid ?? null)
        : null,
      gclid: parsed.data.consent_advertising
        ? (parsed.data.attribution?.gclid ?? null)
        : null,
    }
    if (
      parsed.data.consent_advertising &&
      parsed.data.purchase_event_id
    ) {
      existingMetadata.luxe_purchase_event_id = parsed.data.purchase_event_id
    } else {
      delete existingMetadata.luxe_purchase_event_id
    }
  } else {
    delete existingMetadata.attribution
    delete existingMetadata.luxe_purchase_event_id
  }

  await cartModule.updateCarts(cart.id, { metadata: existingMetadata })

  res.setHeader("Cache-Control", "no-store")
  res.json({
    cart_id: cart.id,
    captured: allowCapture,
  })
}
