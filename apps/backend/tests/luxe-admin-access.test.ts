import { describe, expect, it } from "vitest"
import { isPublicAdminEndpoint } from "../src/modules/luxe-admin-access/authorization"
import { permissionIsGranted, SYSTEM_ROLE_DEFAULTS } from "../src/modules/luxe-admin-access/permissions"
import { permissionForAdminRequest } from "../src/modules/luxe-admin-access/route-policy"

describe("Luxe Admin role permissions", () => {
  const staff = SYSTEM_ROLE_DEFAULTS.find((role) => role.slug === "staff")!.permission_keys
  const support = SYSTEM_ROLE_DEFAULTS.find((role) => role.slug === "support")!.permission_keys

  it("keeps refund, user management, and settings outside staff/support roles", () => {
    for (const role of [staff, support]) {
      expect(permissionIsGranted(role, "order:refund")).toBe(false)
      expect(permissionIsGranted(role, "user:update")).toBe(false)
      expect(permissionIsGranted(role, "storefront_settings:update")).toBe(false)
      expect(permissionIsGranted(role, "admin_access:manage")).toBe(false)
    }
  })

  it("gives Support read and return handling while denying payment reconciliation", () => {
    expect(permissionIsGranted(support, "customer:read")).toBe(true)
    expect(permissionIsGranted(support, "order:read")).toBe(true)
    expect(permissionIsGranted(support, "return:approve")).toBe(true)
    expect(permissionIsGranted(support, "payment:reconcile")).toBe(false)
  })

  it("maps the custom Admin APIs to their domain permissions", () => {
    expect(permissionForAdminRequest("POST", "/admin/orders/order_1/cancel")).toBe("order:cancel")
    expect(permissionForAdminRequest("POST", "/admin/luxe-payments/session_1/reconcile")).toBe("payment:reconcile")
    expect(permissionForAdminRequest("POST", "/admin/orders/order_1/tracking")).toBe("shipment:update")
    expect(permissionForAdminRequest("POST", "/admin/storefront-settings")).toBe("storefront_settings:update")
    expect(permissionForAdminRequest("GET", "/admin/audit-log")).toBe("audit_log:read")
    expect(permissionForAdminRequest("GET", "/admin/modules")).toBe("admin:read")
    expect(permissionForAdminRequest("GET", "/admin/layouts/settings.sidebar/configuration")).toBe("admin:read")
    expect(permissionForAdminRequest("POST", "/admin/layouts/settings.sidebar/configuration")).toBeUndefined()
    expect(permissionForAdminRequest("POST", "/admin/unrecognized/action")).toBeUndefined()
  })

  it("exposes only feature-flags and invite acceptance as public Admin routes", () => {
    expect(isPublicAdminEndpoint("GET", "/admin/feature-flags")).toBe(true)
    expect(isPublicAdminEndpoint("POST", "/admin/invites/accept")).toBe(true)
    expect(isPublicAdminEndpoint("GET", "/admin/invites")).toBe(false)
    expect(isPublicAdminEndpoint("GET", "/admin/users")).toBe(false)
    expect(isPublicAdminEndpoint("POST", "/admin/admin-access/roles")).toBe(false)
  })
})
