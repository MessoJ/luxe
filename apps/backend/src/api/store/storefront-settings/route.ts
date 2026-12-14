import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { DEFAULT_STOREFRONT_SETTINGS, StorefrontSettingsSchema } from "../../../data/luxe-storefront-settings"
import { LUXE_STOREFRONT_SETTINGS_MODULE } from "../../../modules/luxe-storefront-settings/constants"
import type LuxeStorefrontSettingsService from "../../../modules/luxe-storefront-settings/service"

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const service = req.scope.resolve<LuxeStorefrontSettingsService>(
    LUXE_STOREFRONT_SETTINGS_MODULE,
  )
  const setting = (await service.listSettings({ key: "storefront" }))[0]
  res.setHeader(
    "Cache-Control",
    "public, s-maxage=60, stale-while-revalidate=300",
  )
  res.json(
    StorefrontSettingsSchema.parse(
      setting?.settings ?? DEFAULT_STOREFRONT_SETTINGS,
    ),
  )
}
