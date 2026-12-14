import { MedusaError } from "@medusajs/framework/utils"
import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { DEFAULT_STOREFRONT_SETTINGS, StorefrontSettingsSchema } from "../../../data/luxe-storefront-settings"
import { LUXE_STOREFRONT_SETTINGS_MODULE } from "../../../modules/luxe-storefront-settings/constants"
import type LuxeStorefrontSettingsService from "../../../modules/luxe-storefront-settings/service"
import { saveLuxeStorefrontSettingsWorkflow } from "../../../workflows/luxe-storefront-settings"
import { revalidateStorefrontContentBlocks } from "../../../workflows/luxe-content-blocks"
import type { StorefrontSettings } from "../../../data/luxe-storefront-settings"

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const service = req.scope.resolve<LuxeStorefrontSettingsService>(
    LUXE_STOREFRONT_SETTINGS_MODULE,
  )
  const setting = (await service.listSettings({ key: "storefront" }))[0]
  res.json({
    settings: StorefrontSettingsSchema.parse(
      setting?.settings ?? DEFAULT_STOREFRONT_SETTINGS,
    ),
  })
}

export async function POST(
  req: MedusaRequest<{ settings: StorefrontSettings }>,
  res: MedusaResponse,
): Promise<void> {
  const parsed = StorefrontSettingsSchema.safeParse(req.body.settings)
  if (!parsed.success) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      parsed.error.message,
    )
  }
  await saveLuxeStorefrontSettingsWorkflow(req.scope).run({
    input: { settings: parsed.data },
  })
  await revalidateStorefrontContentBlocks(["storefront"])
  res.json({ settings: parsed.data })
}
