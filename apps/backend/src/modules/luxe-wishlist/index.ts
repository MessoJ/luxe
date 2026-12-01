import { Module } from "@medusajs/framework/utils"
import { LUXE_WISHLIST_MODULE } from "./constants"
import LuxeWishlistModuleService from "./service"

export { LUXE_WISHLIST_MODULE }

export default Module(LUXE_WISHLIST_MODULE, {
  service: LuxeWishlistModuleService,
})
