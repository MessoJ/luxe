import { ModuleProvider } from "@medusajs/framework/utils"
import LuxeManualFulfillmentProviderService from "./service"

export default ModuleProvider("fulfillment", {
  services: [LuxeManualFulfillmentProviderService],
})
