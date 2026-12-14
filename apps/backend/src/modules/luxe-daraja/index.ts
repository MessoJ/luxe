import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import LuxeDarajaProviderService from "./service"

export default ModuleProvider(Modules.PAYMENT, {
  services: [LuxeDarajaProviderService],
})
