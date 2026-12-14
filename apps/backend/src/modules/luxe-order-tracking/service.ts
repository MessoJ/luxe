import { MedusaService } from "@medusajs/framework/utils"
import Shipment from "./models/shipment"

class LuxeOrderTrackingModuleService extends MedusaService({
  Shipment,
}) {}

export default LuxeOrderTrackingModuleService
