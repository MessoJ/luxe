import { Module } from "@medusajs/framework/utils"
import { LUXE_SEARCH_HISTORY_MODULE } from "./constants"
import LuxeSearchHistoryModuleService from "./service"

export { LUXE_SEARCH_HISTORY_MODULE }

export default Module(LUXE_SEARCH_HISTORY_MODULE, {
  service: LuxeSearchHistoryModuleService,
})
