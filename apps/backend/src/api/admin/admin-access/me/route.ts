import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { decodeStoredPermissions } from "../../../../modules/luxe-admin-access/permissions"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve("luxeAdminAccess")
  const assignments = await service.listAdminUserRoles({ user_id: req.auth_context.actor_id })
  const roles = await Promise.all(assignments.map((assignment) => service.listAdminRoles({ id: assignment.role_id })))
  const permissions = [...new Set(roles.flatMap((matches) => decodeStoredPermissions(matches[0]?.permission_keys)))]
  res.json({ roles: roles.flatMap((matches) => matches.map(({ id, name, slug }) => ({ id, name, slug }))), permissions })
}
