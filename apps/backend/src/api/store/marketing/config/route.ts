import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  LUXE_MARKETING_MODULE,
  MARKETING_SETTINGS_KEY,
} from "../../../../modules/luxe-marketing/constants"
import type LuxeMarketingService from "../../../../modules/luxe-marketing/service"
import { resolveEffectiveMarketingConfig } from "../../../../modules/luxe-marketing/tracking"

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const service =
    req.scope.resolve<LuxeMarketingService>(LUXE_MARKETING_MODULE)
  const stored = (
    await service.listMarketingSettings({ key: MARKETING_SETTINGS_KEY })
  )[0]
  const effective = resolveEffectiveMarketingConfig(stored)

  res.setHeader("Cache-Control", "no-store")
  // Public store endpoint exposes only browser tag IDs, never server CAPI/Events API tokens.
  res.json({
    marketing: {
      meta_pixel_id: effective.meta_pixel_id,
      tiktok_pixel_id: effective.tiktok_pixel_id,
      ga4_measurement_id: effective.ga4_measurement_id,
      google_ads_conversion_id: effective.google_ads_conversion_id,
      google_ads_conversion_label: effective.google_ads_conversion_label,
      intimate_apparel_policy_confirmed:
        effective.intimate_apparel_policy_confirmed,
    },
  })
}
