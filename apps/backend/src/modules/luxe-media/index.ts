import { Module } from "@medusajs/framework/utils"
import { LUXE_MEDIA_MODULE } from "./constants"
import LuxeMediaModuleService from "./service"

export { LUXE_MEDIA_MODULE }

export default Module(LUXE_MEDIA_MODULE, {
  service: LuxeMediaModuleService,
})
