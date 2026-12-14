import { MedusaError } from "@medusajs/framework/utils"
import { SYSTEM_ROLE_DEFAULTS } from "../permissions"

type RoleSeedService = {
  listAdminRoles: (filter: { slug: string }) => Promise<Array<{ id: string; is_system?: boolean; permission_keys?: unknown }>>
  createAdminRoles: (data: { name: string; slug: string; description: string; permission_keys: string; is_system: boolean }) => Promise<unknown>
  updateAdminRoles?: (data: { id?: string; permission_keys?: string; description?: string }) => Promise<unknown>
}

export async function seedSystemRoles(service: RoleSeedService) {
  for (const definition of SYSTEM_ROLE_DEFAULTS) {
    const encodedPermissions = JSON.stringify(definition.permission_keys)
    const existing = await service.listAdminRoles({ slug: definition.slug })
    if (existing.length) {
      const current = existing[0]
      if (
        current.is_system !== false &&
        service.updateAdminRoles &&
        current.permission_keys !== encodedPermissions
      ) {
        await service.updateAdminRoles({
          id: current.id,
          permission_keys: encodedPermissions,
          description: definition.description,
        })
      }
      continue
    }

    try {
      await service.createAdminRoles({
        ...definition,
        permission_keys: encodedPermissions,
        is_system: true,
      })
    } catch {
      const racedInsert = await service.listAdminRoles({
        slug: definition.slug,
      })
      if (!racedInsert.length) {
        throw new MedusaError(
          MedusaError.Types.UNEXPECTED_STATE,
          `Could not seed the ${definition.name} Admin role.`,
        )
      }
    }
  }
}
