import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import {
  LUXE_MARKETING_MODULE,
  MARKETING_SETTINGS_KEY,
} from "../../../../modules/luxe-marketing/constants"
import type LuxeMarketingService from "../../../../modules/luxe-marketing/service"
import { resolveEffectiveMarketingConfig } from "../../../../modules/luxe-marketing/tracking"
import { saveMarketingSettingsWorkflow } from "../../../../workflows/luxe-marketing"

const MarketingSettingsBodySchema = z.object({
  meta_pixel_id: z.string().trim().max(120).nullable().optional(),
  meta_capi_token: z.string().trim().max(500).nullable().optional(),
  clear_meta_capi_token: z.boolean().optional(),
  tiktok_pixel_id: z.string().trim().max(120).nullable().optional(),
  tiktok_events_token: z.string().trim().max(500).nullable().optional(),
  clear_tiktok_events_token: z.boolean().optional(),
  ga4_measurement_id: z.string().trim().max(120).nullable().optional(),
  google_ads_conversion_id: z.string().trim().max(120).nullable().optional(),
  google_ads_conversion_label: z.string().trim().max(120).nullable().optional(),
  intimate_apparel_policy_confirmed: z.boolean().optional(),
})

function serializeSettings(
  stored:
    | Awaited<ReturnType<LuxeMarketingService["listMarketingSettings"]>>[number]
    | undefined,
) {
  const effective = resolveEffectiveMarketingConfig(stored)
  return {
    meta_pixel_id: effective.meta_pixel_id,
    meta_capi_configured: Boolean(effective.meta_capi_token),
    tiktok_pixel_id: effective.tiktok_pixel_id,
    tiktok_events_configured: Boolean(effective.tiktok_events_token),
    ga4_measurement_id: effective.ga4_measurement_id,
    google_ads_conversion_id: effective.google_ads_conversion_id,
    google_ads_conversion_label: effective.google_ads_conversion_label,
    intimate_apparel_policy_confirmed:
      effective.intimate_apparel_policy_confirmed,
  }
}

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const service =
    req.scope.resolve<LuxeMarketingService>(LUXE_MARKETING_MODULE)
  const stored = (
    await service.listMarketingSettings({ key: MARKETING_SETTINGS_KEY })
  )[0]
  res.json({ settings: serializeSettings(stored) })
}

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const parsed = MarketingSettingsBodySchema.safeParse(req.body)
  if (!parsed.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, parsed.error.message)
  }

  const actorId =
    (req as MedusaRequest & { auth_context?: { actor_id?: string } })
      .auth_context?.actor_id ?? null

  const { result } = await saveMarketingSettingsWorkflow(req.scope).run({
    input: {
      ...parsed.data,
      updated_by: actorId,
    },
  })

  res.json({ settings: serializeSettings(result.settings) })
}
