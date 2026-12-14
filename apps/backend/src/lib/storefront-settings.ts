import type { MedusaContainer } from "@medusajs/framework/types"
import {
  DEFAULT_STOREFRONT_SETTINGS,
  StorefrontSettingsSchema,
} from "../data/luxe-storefront-settings"
import { LUXE_STOREFRONT_SETTINGS_MODULE } from "../modules/luxe-storefront-settings/constants"
import type LuxeStorefrontSettingsService from "../modules/luxe-storefront-settings/service"

export async function getLuxeStorefrontSettings(
  container: MedusaContainer,
) {
  const service = container.resolve<LuxeStorefrontSettingsService>(
    LUXE_STOREFRONT_SETTINGS_MODULE,
  )
  const setting = (await service.listSettings({ key: "storefront" }))[0]

  return StorefrontSettingsSchema.parse(
    setting?.settings ?? DEFAULT_STOREFRONT_SETTINGS,
  )
}
