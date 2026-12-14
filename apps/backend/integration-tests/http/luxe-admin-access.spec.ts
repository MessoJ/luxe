/// <reference types="jest" />

import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import type { MedusaContainer } from "@medusajs/framework"
import { generateJwtToken, Modules } from "@medusajs/framework/utils"
import type LuxeAdminAccessService from "../../src/modules/luxe-admin-access/service"
import { seedSystemRoles } from "../../src/modules/luxe-admin-access/lib/seed-system-roles"

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let ownerHeaders: Record<string, string>
    let staffHeaders: Record<string, string>
    let supportHeaders: Record<string, string>
    let targetUserId: string

    beforeAll(async () => {
      const container = getContainer() as MedusaContainer
      const users = container.resolve(Modules.USER)
      const auth = container.resolve(Modules.AUTH)
      const access = container.resolve("luxeAdminAccess") as LuxeAdminAccessService
      await seedSystemRoles(access)
      const secret = process.env.JWT_SECRET
      if (!secret) throw new Error("JWT_SECRET is required for RBAC integration tests.")

      const roleBySlug = new Map(
        (await access.listAdminRoles({})).map((role) => [role.slug, role]),
      )
      for (const slug of ["owner", "staff", "support"]) {
        if (!roleBySlug.has(slug)) throw new Error(`The system ${slug} role was not seeded.`)
      }
      targetUserId = (await users.createUsers({ email: "luxe-rbac-target@test.local" })).id

      const makeAdmin = async (slug: string) => {
        const email = `luxe-rbac-${slug}@test.local`
        const user = await users.createUsers({ email })
        const identity = await auth.createAuthIdentities({
          provider_identities: [{
            provider: "emailpass",
            entity_id: email,
            provider_metadata: { password: "local-test-password" },
          }],
          app_metadata: { user_id: user.id },
        })
        await access.createAdminUserRoles({
          user_id: user.id,
          role_id: roleBySlug.get(slug)!.id,
          assigned_by: user.id,
        })
        return {
          authorization: `Bearer ${generateJwtToken({
            actor_id: user.id,
            actor_type: "user",
            auth_identity_id: identity.id,
          }, { secret, expiresIn: "1d" })}`,
        }
      }

      ;[ownerHeaders, staffHeaders, supportHeaders] = await Promise.all([
        makeAdmin("owner"),
        makeAdmin("staff"),
        makeAdmin("support"),
      ])
    })

    it("enforces owner-only role management for all three system roles", async () => {
      const ownerResponse = await api.get("/admin/admin-access/roles", { headers: ownerHeaders })
      expect(ownerResponse.status).toBe(200)
      expect(ownerResponse.data.roles.map((role: { slug: string }) => role.slug)).toEqual(
        expect.arrayContaining(["owner", "staff", "support"]),
      )

      const [staffResponse, supportResponse] = await Promise.all([
        api.get("/admin/admin-access/roles", { headers: staffHeaders, validateStatus: () => true }),
        api.get("/admin/admin-access/roles", { headers: supportHeaders, validateStatus: () => true }),
      ])
      expect(staffResponse.status).toBe(403)
      expect(supportResponse.status).toBe(403)

      const [staffAccess, supportAccess] = await Promise.all([
        api.get("/admin/admin-access/me", { headers: staffHeaders }),
        api.get("/admin/admin-access/me", { headers: supportHeaders }),
      ])
      expect(staffAccess.data.permissions).toContain("product:update")
      expect(staffAccess.data.permissions).not.toContain("order:refund")
      expect(supportAccess.data.permissions).toContain("return:approve")
      expect(supportAccess.data.permissions).not.toContain("admin_access:manage")

      const staffUsers = await api.get("/admin/users", {
        headers: staffHeaders,
        validateStatus: () => true,
      })
      expect(staffUsers.status).toBe(403)

      await new Promise((resolve) => setTimeout(resolve, 100))
      const audit = await api.get("/admin/audit-log?limit=100", { headers: ownerHeaders })
      expect(audit.data.audit_events).toEqual(expect.arrayContaining([
        expect.objectContaining({ outcome: "denied", status_code: 403, resource: "admin_access" }),
        expect.objectContaining({ outcome: "succeeded", status_code: 200, resource: "admin_access" }),
      ]))
    })

    it("creates, edits, assigns, protects, and removes custom roles", async () => {
      const created = await api.post("/admin/admin-access/roles", {
        name: "Catalog Viewer",
        slug: "catalog-viewer",
        description: "Read the catalog.",
        permission_keys: ["product:read"],
      }, { headers: ownerHeaders })
      expect(created.status).toBe(201)
      const roleId = created.data.role.id as string

      const updated = await api.post(`/admin/admin-access/roles/${roleId}`, {
        name: "Catalog Editor",
        slug: "catalog-editor",
        description: "Read and update the catalog.",
        permission_keys: ["product:read", "product:update"],
      }, { headers: ownerHeaders })
      expect(updated.status).toBe(200)

      const assigned = await api.post(`/admin/admin-access/users/${targetUserId}/roles`, {
        role_id: roleId,
      }, { headers: ownerHeaders })
      expect(assigned.status).toBe(201)

      const blockedDelete = await api.delete(`/admin/admin-access/roles/${roleId}`, {
        headers: ownerHeaders,
        validateStatus: () => true,
      })
      expect(blockedDelete.status).not.toBe(200)

      const removed = await api.delete(`/admin/admin-access/users/${targetUserId}/roles/${roleId}`, {
        headers: ownerHeaders,
      })
      expect(removed.status).toBe(200)

      const deleted = await api.delete(`/admin/admin-access/roles/${roleId}`, {
        headers: ownerHeaders,
      })
      expect(deleted.status).toBe(200)
    })
  },
})
