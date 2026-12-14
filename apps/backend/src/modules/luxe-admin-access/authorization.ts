import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { INITIAL_OWNER_CLAIM_ID } from "./constants"
import { decodeStoredPermissions, permissionIsGranted } from "./permissions"
import { permissionForAdminRequest } from "./route-policy"
import { seedSystemRoles } from "./lib/seed-system-roles"

// Medusa exposes feature flags without authentication before sign-in, and
// POST /admin/invites/accept authenticates with a registration auth_identity_id
// before any user record (actor_id) exists. Medusa's own route middleware runs
// authenticate(..., { allowUnregistered: true }) and validates the invite token.
const PUBLIC_ADMIN_ENDPOINTS = new Set([
  "GET /admin/feature-flags",
  "POST /admin/invites/accept",
])

export const isPublicAdminEndpoint = (method: string, adminPath: string) =>
  PUBLIC_ADMIN_ENDPOINTS.has(`${method.toUpperCase()} ${adminPath}`)

type AccessService = {
  listAdminAccessBootstrapClaims: (filter: { id: string }) => Promise<Array<{ user_id: string }>>
  createAdminAccessBootstrapClaims: (data: { id: string; user_id: string }) => Promise<unknown>
  listAdminRoles: (filter: { slug?: string; id?: string }) => Promise<Array<{ id: string; slug: string; is_system?: boolean; permission_keys: unknown }>>
  createAdminRoles: (data: { name: string; slug: string; description: string; permission_keys: string; is_system: boolean }) => Promise<unknown>
  updateAdminRoles: (data: { id?: string; permission_keys?: string; description?: string }) => Promise<unknown>
  listAdminUserRoles: (filter: { user_id?: string; role_id?: string }) => Promise<Array<{ user_id: string; role_id: string }>>
  createAdminUserRoles: (data: { user_id: string; role_id: string; assigned_by: string }) => Promise<unknown>
  createAdminAuditEvents: (data: Record<string, unknown>) => Promise<unknown>
}

const recordAuditEvent = async (
  service: AccessService,
  event: Record<string, unknown>,
) => {
  try {
    await service.createAdminAuditEvents(event)
  } catch (error) {
    // The authorization decision remains enforced if audit storage is unavailable.
    console.error("Luxe Admin audit event could not be persisted", error)
  }
}

const resolveBootstrapOwner = async (service: AccessService, actorId: string) => {
  const configuredOwnerId = process.env.LUXE_INITIAL_OWNER_USER_ID
  if (!configuredOwnerId || configuredOwnerId !== actorId) return false

  const claims = await service.listAdminAccessBootstrapClaims({ id: INITIAL_OWNER_CLAIM_ID })
  if (claims.length && claims[0].user_id !== actorId) return false

  if (!claims.length) {
    try {
      await service.createAdminAccessBootstrapClaims({
        id: INITIAL_OWNER_CLAIM_ID,
        user_id: actorId,
      })
    } catch {
      const racedClaim = await service.listAdminAccessBootstrapClaims({ id: INITIAL_OWNER_CLAIM_ID })
      if (!racedClaim.length || racedClaim[0].user_id !== actorId) return false
    }
  }

  const ownerRoles = await service.listAdminRoles({ slug: "owner" })
  if (!ownerRoles.length) return false
  const assignments = await service.listAdminUserRoles({ user_id: actorId })
  if (!assignments.some((assignment) => assignment.role_id === ownerRoles[0].id)) {
    try {
      await service.createAdminUserRoles({
        user_id: actorId,
        role_id: ownerRoles[0].id,
        assigned_by: actorId,
      })
    } catch {
      // A concurrent first request can win the unique(user_id, role_id) insert.
      const racedAssignments = await service.listAdminUserRoles({ user_id: actorId })
      if (!racedAssignments.some((assignment) => assignment.role_id === ownerRoles[0].id)) {
        return false
      }
    }
  }
  return true
}

export const authorizeLuxeAdminRequest = async (
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
) => {
  const authContext = (req as typeof req & { auth_context?: { actor_id: string } }).auth_context
  const actorId = authContext?.actor_id
  const service = req.scope.resolve("luxeAdminAccess") as unknown as AccessService
  const originalPath = req.originalUrl.split("?")[0]
  const adminPath = originalPath.startsWith("/admin/") || originalPath === "/admin"
    ? originalPath
    : `/admin${originalPath.startsWith("/") ? "" : "/"}${originalPath}`
  if (isPublicAdminEndpoint(req.method, adminPath)) {
    next()
    return
  }
  const requiredPermission = permissionForAdminRequest(req.method, adminPath)
  const pathname = adminPath.replace(/^\/admin\/?/, "") || "admin"

  if (!actorId) {
    await recordAuditEvent(service, {
      actor_id: actorId ?? null,
      action: `${req.method} ${pathname}`,
      resource: pathname.split("/")[0],
      resource_id: null,
      outcome: "denied",
      method: req.method,
      request_id: typeof req.headers["x-request-id"] === "string" ? req.headers["x-request-id"] : null,
      status_code: 401,
    })
    res.status(401).json({ message: "You do not have access to this Admin action." })
    return
  }

  await seedSystemRoles(service)
  let assignments = await service.listAdminUserRoles({ user_id: actorId })
  if (!assignments.length) {
    await resolveBootstrapOwner(service, actorId)
    assignments = await service.listAdminUserRoles({ user_id: actorId })
  }

  const roles = await Promise.all(
    assignments.map((assignment) => service.listAdminRoles({ id: assignment.role_id })),
  )
  const granted = roles.flatMap((matches) => decodeStoredPermissions(matches[0]?.permission_keys))
  // Owners retain full Medusa Admin access, including newly added core endpoints.
  // Other roles fail closed when an endpoint has no explicit policy mapping.
  const authorized = requiredPermission
    ? permissionIsGranted(granted, requiredPermission)
    : granted.includes("*")
  const resourceId = req.params?.id ?? null

  if (!authorized) {
    await recordAuditEvent(service, {
      actor_id: actorId,
      action: `${req.method} ${pathname}`,
      resource: requiredPermission?.split(":")[0] ?? "unmapped_admin_endpoint",
      resource_id: resourceId,
      outcome: "denied",
      method: req.method,
      request_id: typeof req.headers["x-request-id"] === "string" ? req.headers["x-request-id"] : null,
      status_code: 403,
    })
    res.status(403).json({ message: "Your Luxe role does not allow this action." })
    return
  }

  res.on("finish", () => {
    void recordAuditEvent(service, {
      actor_id: actorId,
      action: `${req.method} ${pathname}`,
      resource: requiredPermission?.split(":")[0] ?? "unmapped_admin_endpoint",
      resource_id: resourceId,
      outcome: res.statusCode < 400 ? "succeeded" : "failed",
      method: req.method,
      request_id: typeof req.headers["x-request-id"] === "string" ? req.headers["x-request-id"] : null,
      status_code: res.statusCode,
    })
  })
  next()
}
