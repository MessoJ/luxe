import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  deleteLuxeAdminRoleWorkflow,
  updateLuxeAdminRoleWorkflow,
} from "../../../../../workflows/luxe-admin-access"
import {
  ADMIN_PERMISSION_CATALOG,
  decodeStoredPermissions,
} from "../../../../../modules/luxe-admin-access/permissions"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const body = req.body as Record<string, unknown>
  const { name, slug, description, permission_keys: permissionKeys } = body
  if (
    typeof name !== "string" ||
    typeof slug !== "string" ||
    typeof description !== "string" ||
    !Array.isArray(permissionKeys) ||
    !permissionKeys.every((permission) => typeof permission === "string" && ADMIN_PERMISSION_CATALOG.includes(permission as never))
  ) {
    res.status(400).json({ message: "Provide a role name, slug, description, and valid permission keys." })
    return
  }
  const service = req.scope.resolve("luxeAdminAccess")
  const assignments = await service.listAdminUserRoles({ user_id: req.auth_context.actor_id })
  const roles = await Promise.all(assignments.map((assignment) => service.listAdminRoles({ id: assignment.role_id })))
  const actorPermissions: string[] = roles.flatMap((matches) => decodeStoredPermissions(matches[0]?.permission_keys))
  const { result } = await updateLuxeAdminRoleWorkflow(req.scope).run({
    input: {
      actor_id: req.auth_context.actor_id,
      actor_permissions: actorPermissions,
      role_id: req.params.id,
      name,
      slug,
      description,
      permission_keys: permissionKeys as string[],
    },
  })
  res.json(result)
}

export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { result } = await deleteLuxeAdminRoleWorkflow(req.scope).run({
    input: { role_id: req.params.id },
  })
  res.json(result)
}
