import { MedusaService } from "@medusajs/framework/utils"
import Setting from "./models/setting"

class LuxeStorefrontSettingsService extends MedusaService({
  Setting,
}) {}

export default LuxeStorefrontSettingsService
