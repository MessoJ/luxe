import { Module } from "@medusajs/framework/utils"
import { LUXE_CONSENT_MODULE } from "./constants"
import LuxeConsentService from "./service"

export { LUXE_CONSENT_MODULE }

export default Module(LUXE_CONSENT_MODULE, {
  service: LuxeConsentService,
})
