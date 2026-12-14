import { MedusaService } from "@medusajs/framework/utils"
import {
  AdminAccessBootstrapClaim,
  AdminAuditEvent,
  AdminRole,
  AdminUserRole,
} from "./models"

class LuxeAdminAccessService extends MedusaService({
  AdminRole,
  AdminUserRole,
  AdminAuditEvent,
  AdminAccessBootstrapClaim,
}) {}

export default LuxeAdminAccessService
