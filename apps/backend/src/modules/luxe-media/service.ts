import { MedusaService } from "@medusajs/framework/utils"
import MediaAsset from "./models/media-asset"
import MediaAssetLink from "./models/media-asset-link"

class LuxeMediaModuleService extends MedusaService({
  MediaAsset,
  MediaAssetLink,
}) {}

export default LuxeMediaModuleService
