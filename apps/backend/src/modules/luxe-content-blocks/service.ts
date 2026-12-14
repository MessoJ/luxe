import { MedusaService } from "@medusajs/framework/utils"
import ContentBlock from "./models/content-block"
import SaleSchedule from "./models/sale-schedule"

class LuxeContentBlocksService extends MedusaService({
  ContentBlock,
  SaleSchedule,
}) {}

export default LuxeContentBlocksService
