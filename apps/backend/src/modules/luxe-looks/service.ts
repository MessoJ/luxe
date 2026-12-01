import { MedusaService } from "@medusajs/framework/utils"
import Look from "./models/look"
import LookItem from "./models/look-item"

class LuxeLooksModuleService extends MedusaService({
  Look,
  LookItem,
}) {}

export default LuxeLooksModuleService
