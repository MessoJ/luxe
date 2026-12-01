import { Module } from "@medusajs/framework/utils"
import { LUXE_REVIEWS_MODULE } from "./constants"
import LuxeReviewsModuleService from "./service"

export { LUXE_REVIEWS_MODULE }

export default Module(LUXE_REVIEWS_MODULE, {
  service: LuxeReviewsModuleService,
})
