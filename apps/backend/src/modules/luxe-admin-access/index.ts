import { Module } from "@medusajs/framework/utils"
import { LUXE_ADMIN_ACCESS_MODULE } from "./constants"
import LuxeAdminAccessService from "./service"

export { LUXE_ADMIN_ACCESS_MODULE }

export default Module(LUXE_ADMIN_ACCESS_MODULE, {
  service: LuxeAdminAccessService,
})
