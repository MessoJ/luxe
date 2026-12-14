import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { assignLuxeAdminRoleWorkflow } from "../../../../../../workflows/luxe-admin-access"
import { decodeStoredPermissions } from "../../../../../../modules/luxe-admin-access/permissions"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve("luxeAdminAccess")
  const assignments = await service.listAdminUserRoles({ user_id: req.params.user_id })
  const roles = await Promise.all(assignments.map((assignment) => service.listAdminRoles({ id: assignment.role_id })))
  res.json({ assignments: assignments.map((assignment, index) => ({
    ...assignment,
    role: roles[index][0] && {
      ...roles[index][0],
      permission_keys: decodeStoredPermissions(roles[index][0].permission_keys),
    },
  })) })
}

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { role_id: roleId } = req.body as { role_id?: unknown }
  if (typeof roleId !== "string" || !roleId.trim()) {
    res.status(400).json({ message: "A role_id is required." })
    return
  }
  const service = req.scope.resolve("luxeAdminAccess")
  const actorAssignments = await service.listAdminUserRoles({ user_id: req.auth_context.actor_id })
  const actorRoles = await Promise.all(actorAssignments.map((assignment) => service.listAdminRoles({ id: assignment.role_id })))
  const actorPermissions: string[] = actorRoles.flatMap((matches) => decodeStoredPermissions(matches[0]?.permission_keys))
  const { result } = await assignLuxeAdminRoleWorkflow(req.scope).run({
    input: {
      actor_id: req.auth_context.actor_id,
      actor_permissions: actorPermissions,
      user_id: req.params.user_id,
      role_id: roleId,
    },
  })
  res.status(201).json(result)
}
