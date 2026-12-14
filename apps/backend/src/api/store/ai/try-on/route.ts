import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import {
  inspectAiTextInput,
  inspectTryOnImageUpload,
} from "../../../../lib/luxe-ai-security"
import { runVirtualTryOn } from "../../../../lib/luxe-ai-tryon"

const TryOnBodySchema = z.object({
  product_id: z.string().min(1).max(120),
  color: z.string().max(60).nullable().optional(),
  image_base64: z.string().min(1).max(9_000_000),
  mime_type: z.string().min(1).max(60),
  adult_self_consent: z.boolean(),
})

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const parsed = TryOnBodySchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({
      message: "Please choose an item and upload a valid image file.",
      error: "Please choose an item and upload a valid image file.",
    })
    return
  }

  if (parsed.data.color) {
    const colorCheck = inspectAiTextInput(parsed.data.color, "try_on")
    if (!colorCheck.allowed) {
      res.status(422).json({
        blocked: true,
        category: colorCheck.category,
        incident_id: colorCheck.incidentId,
        message: colorCheck.publicMessage,
        error: colorCheck.publicMessage,
      })
      return
    }
  }

  const imageCheck = inspectTryOnImageUpload({
    imageBase64: parsed.data.image_base64,
    mimeType: parsed.data.mime_type,
    adultSelfConsent: parsed.data.adult_self_consent,
  })
  if (!imageCheck.allowed) {
    res.status(422).json({
      blocked: true,
      category: imageCheck.category,
      incident_id: imageCheck.incidentId,
      message: imageCheck.publicMessage,
      error: imageCheck.publicMessage,
    })
    return
  }

  const response = await runVirtualTryOn(req.scope, {
    productId: parsed.data.product_id,
    color: parsed.data.color ?? null,
    imageBuffer: imageCheck.buffer,
    mimeType: imageCheck.mimeType,
  })

  res.json(response)
}
