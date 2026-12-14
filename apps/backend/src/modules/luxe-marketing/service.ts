import { MedusaService } from "@medusajs/framework/utils"
import AdSpendEntry from "./models/ad-spend-entry"
import ConversionDispatchLog from "./models/conversion-dispatch-log"
import MarketingSetting from "./models/marketing-setting"

class LuxeMarketingService extends MedusaService({
  MarketingSetting,
  AdSpendEntry,
  ConversionDispatchLog,
}) {}

export default LuxeMarketingService
