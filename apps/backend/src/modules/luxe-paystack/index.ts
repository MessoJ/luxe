import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import LuxePaystackProviderService from "./service"

export default ModuleProvider(Modules.PAYMENT, {
  services: [LuxePaystackProviderService],
})
