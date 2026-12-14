import { Module } from "@medusajs/framework/utils"
import { LUXE_STOREFRONT_SETTINGS_MODULE } from "./constants"
import LuxeStorefrontSettingsService from "./service"

export { LUXE_STOREFRONT_SETTINGS_MODULE }

export default Module(LUXE_STOREFRONT_SETTINGS_MODULE, {
  service: LuxeStorefrontSettingsService,
})
