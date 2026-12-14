import { Module } from "@medusajs/framework/utils"
import { LUXE_CUSTOMER_DATA_REQUESTS_MODULE } from "./constants"
import LuxeCustomerDataRequestsService from "./service"

export { LUXE_CUSTOMER_DATA_REQUESTS_MODULE }

export default Module(LUXE_CUSTOMER_DATA_REQUESTS_MODULE, {
  service: LuxeCustomerDataRequestsService,
})
