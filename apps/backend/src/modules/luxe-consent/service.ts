import { MedusaService } from "@medusajs/framework/utils"
import ConsentRecord from "./models/consent-record"

class LuxeConsentService extends MedusaService({
  ConsentRecord,
}) {}

export default LuxeConsentService
