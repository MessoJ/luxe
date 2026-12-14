import { Module } from "@medusajs/framework/utils"
import { LUXE_ORDER_TRACKING_MODULE } from "./constants"
import LuxeOrderTrackingModuleService from "./service"

export { LUXE_ORDER_TRACKING_MODULE }

export default Module(LUXE_ORDER_TRACKING_MODULE, {
  service: LuxeOrderTrackingModuleService,
})
