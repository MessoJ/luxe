import { Module } from "@medusajs/framework/utils"
import { LUXE_MARKETING_MODULE } from "./constants"
import LuxeMarketingService from "./service"

export { LUXE_MARKETING_MODULE }

export default Module(LUXE_MARKETING_MODULE, {
  service: LuxeMarketingService,
})
