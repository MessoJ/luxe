import { MedusaService } from "@medusajs/framework/utils"
import CustomerDataRequest from "./models/request"

class LuxeCustomerDataRequestsService extends MedusaService({
  CustomerDataRequest,
}) {}

export default LuxeCustomerDataRequestsService
