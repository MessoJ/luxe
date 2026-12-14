import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { removeLuxeAdminRoleWorkflow } from "../../../../../../../workflows/luxe-admin-access"
import { decodeStoredPermissions } from "../../../../../../../modules/luxe-admin-access/permissions"

export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve("luxeAdminAccess")
  const assignments = await service.listAdminUserRoles({ user_id: req.auth_context.actor_id })
  const roles = await Promise.all(assignments.map((assignment) => service.listAdminRoles({ id: assignment.role_id })))
  const actorPermissions: string[] = roles.flatMap((matches) => decodeStoredPermissions(matches[0]?.permission_keys))
  const { result } = await removeLuxeAdminRoleWorkflow(req.scope).run({
    input: {
      actor_id: req.auth_context.actor_id,
      user_id: req.params.user_id,
      role_id: req.params.role_id,
      actor_permissions: actorPermissions,
    },
  })
  res.json(result)
}
