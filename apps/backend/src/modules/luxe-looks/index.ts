import { Module } from "@medusajs/framework/utils"
import { LUXE_LOOKS_MODULE } from "./constants"
import LuxeLooksModuleService from "./service"

export { LUXE_LOOKS_MODULE }

export default Module(LUXE_LOOKS_MODULE, {
  service: LuxeLooksModuleService,
})
