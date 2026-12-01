import { MedusaService } from "@medusajs/framework/utils"
import Review from "./models/review"

class LuxeReviewsModuleService extends MedusaService({
  Review,
}) {}

export default LuxeReviewsModuleService
