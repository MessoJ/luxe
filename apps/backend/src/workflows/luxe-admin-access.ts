import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { decodeStoredPermissions, permissionIsGranted } from "../modules/luxe-admin-access/permissions"

type CreateRoleInput = {
  actor_id: string
  actor_permissions: string[]
  name: string
  slug: string
  description: string
  permission_keys: string[]
}

const createLuxeAdminRoleStep = createStep(
  "create-luxe-admin-role",
  async (input: CreateRoleInput, { container }) => {
    const service = container.resolve("luxeAdminAccess")
    if (!input.name.trim() || !/^[a-z][a-z0-9-]{1,39}$/.test(input.slug)) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Role name or slug is invalid.")
    }
    if (["owner", "staff", "support"].includes(input.slug) || input.permission_keys.includes("*")) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "System role names and wildcard permissions are reserved.")
    }
    if (input.permission_keys.some((permission) =>
      permission !== "*" && !permissionIsGranted(input.actor_permissions, permission),
    )) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "A role cannot grant permissions its creator does not have.")
    }
    const created = await service.createAdminRoles({
      name: input.name.trim(),
      slug: input.slug,
      description: input.description.trim(),
      permission_keys: JSON.stringify([...new Set(input.permission_keys)]),
      is_system: false,
    })
    return new StepResponse(created, created.id)
  },
  async (id, { container }) => {
    if (id) await container.resolve("luxeAdminAccess").deleteAdminRoles(id)
  },
)

export const createLuxeAdminRoleWorkflow = createWorkflow(
  "create-luxe-admin-role",
  function (input: CreateRoleInput) {
    const role = createLuxeAdminRoleStep(input)
    return new WorkflowResponse({ role })
  },
)

type UpdateRoleInput = CreateRoleInput & { role_id: string }

const updateLuxeAdminRoleStep = createStep(
  "update-luxe-admin-role",
  async (input: UpdateRoleInput, { container }) => {
    const service = container.resolve("luxeAdminAccess")
    const existing = (await service.listAdminRoles({ id: input.role_id }))[0]
    if (!existing) throw new MedusaError(MedusaError.Types.NOT_FOUND, "The role does not exist.")
    if (existing.is_system || ["owner", "staff", "support"].includes(input.slug) || input.permission_keys.includes("*")) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "System roles and wildcard permissions cannot be changed.")
    }
    if (!input.name.trim() || !/^[a-z][a-z0-9-]{1,39}$/.test(input.slug)) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Role name or slug is invalid.")
    }
    if (input.permission_keys.some((permission) => !permissionIsGranted(input.actor_permissions, permission))) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "A role cannot grant permissions its editor does not have.")
    }
    const before = {
      id: existing.id,
      name: existing.name,
      slug: existing.slug,
      description: existing.description,
      permission_keys: existing.permission_keys,
      is_system: existing.is_system,
    }
    const role = await service.updateAdminRoles({
      id: existing.id,
      name: input.name.trim(),
      slug: input.slug,
      description: input.description.trim(),
      permission_keys: JSON.stringify([...new Set(input.permission_keys)]),
    })
    return new StepResponse(role, before)
  },
  async (before, { container }) => {
    if (before) await container.resolve("luxeAdminAccess").updateAdminRoles(before)
  },
)

export const updateLuxeAdminRoleWorkflow = createWorkflow(
  "update-luxe-admin-role",
  function (input: UpdateRoleInput) {
    const role = updateLuxeAdminRoleStep(input)
    return new WorkflowResponse({ role })
  },
)

type DeleteRoleInput = { role_id: string }

const deleteLuxeAdminRoleStep = createStep(
  "delete-luxe-admin-role",
  async (input: DeleteRoleInput, { container }) => {
    const service = container.resolve("luxeAdminAccess")
    const role = (await service.listAdminRoles({ id: input.role_id }))[0]
    if (!role) throw new MedusaError(MedusaError.Types.NOT_FOUND, "The role does not exist.")
    if (role.is_system) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "System roles cannot be deleted.")
    const assignments = await service.listAdminUserRoles({ role_id: role.id })
    if (assignments.length) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Remove this role from all users before deleting it.")
    }
    await service.deleteAdminRoles(role.id)
    return new StepResponse(role, role)
  },
  async (role, { container }) => {
    if (role) await container.resolve("luxeAdminAccess").createAdminRoles(role)
  },
)

export const deleteLuxeAdminRoleWorkflow = createWorkflow(
  "delete-luxe-admin-role",
  function (input: DeleteRoleInput) {
    const role = deleteLuxeAdminRoleStep(input)
    return new WorkflowResponse({ role })
  },
)

type AssignRoleInput = {
  actor_id: string
  actor_permissions: string[]
  user_id: string
  role_id: string
}

const assignLuxeAdminRoleStep = createStep(
  "assign-luxe-admin-role",
  async (input: AssignRoleInput, { container }) => {
    const service = container.resolve("luxeAdminAccess")
    const roles = await service.listAdminRoles({ id: input.role_id })
    const role = roles[0]
    if (!role) throw new MedusaError(MedusaError.Types.NOT_FOUND, "The selected role does not exist.")
    if (!input.user_id.trim()) throw new MedusaError(MedusaError.Types.INVALID_DATA, "A Medusa user ID is required.")
    const userModule = container.resolve(Modules.USER)
    await userModule.retrieveUser(input.user_id)
    const rolePermissions = decodeStoredPermissions(role.permission_keys)
    if (rolePermissions.some((permission: string) =>
      permission !== "*" && !permissionIsGranted(input.actor_permissions, permission),
    ) || (rolePermissions.includes("*") && !input.actor_permissions.includes("*"))) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "You cannot assign a role with permissions you do not hold.")
    }
    const existing = await service.listAdminUserRoles({ user_id: input.user_id })
    const existingAssignment = existing.find((assignment: { role_id: string }) => assignment.role_id === role.id)
    if (existingAssignment) {
      return new StepResponse({
        assignment_id: existingAssignment.id,
        user_id: existingAssignment.user_id,
        role_id: existingAssignment.role_id,
        already_assigned: true,
      }, { id: existingAssignment.id, keep: true })
    }
    const assignment = await service.createAdminUserRoles({
      user_id: input.user_id,
      role_id: role.id,
      assigned_by: input.actor_id,
    })
    return new StepResponse({
      assignment_id: assignment.id,
      user_id: assignment.user_id,
      role_id: assignment.role_id,
      already_assigned: false,
    }, { id: assignment.id, keep: false })
  },
  async (compensation, { container }) => {
    if (compensation && !compensation.keep) {
      await container.resolve("luxeAdminAccess").deleteAdminUserRoles(compensation.id)
    }
  },
)

export const assignLuxeAdminRoleWorkflow = createWorkflow(
  "assign-luxe-admin-role",
  function (input: AssignRoleInput) {
    const assignment = assignLuxeAdminRoleStep(input)
    return new WorkflowResponse({ assignment })
  },
)

type RemoveRoleInput = { user_id: string; role_id: string; actor_id: string; actor_permissions: string[] }

const removeLuxeAdminRoleStep = createStep(
  "remove-luxe-admin-role",
  async (input: RemoveRoleInput, { container }) => {
    const service = container.resolve("luxeAdminAccess")
    const role = (await service.listAdminRoles({ id: input.role_id }))[0]
    if (!role) throw new MedusaError(MedusaError.Types.NOT_FOUND, "The selected role does not exist.")
    if (decodeStoredPermissions(role.permission_keys).some((permission) =>
      permission !== "*" && !permissionIsGranted(input.actor_permissions, permission),
    )) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "You cannot remove a role with permissions you do not hold.")
    }
    const assignment = (await service.listAdminUserRoles({ user_id: input.user_id, role_id: input.role_id }))[0]
    if (!assignment) throw new MedusaError(MedusaError.Types.NOT_FOUND, "That role is not assigned to the user.")
    if (role.slug === "owner") {
      const owners = await service.listAdminUserRoles({ role_id: role.id })
      if (owners.length <= 1) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "The last Owner role cannot be removed.")
    }
    await service.deleteAdminUserRoles(assignment.id)
    return new StepResponse(assignment, assignment)
  },
  async (assignment, { container }) => {
    if (assignment) await container.resolve("luxeAdminAccess").createAdminUserRoles(assignment)
  },
)

export const removeLuxeAdminRoleWorkflow = createWorkflow(
  "remove-luxe-admin-role",
  function (input: RemoveRoleInput) {
    const assignment = removeLuxeAdminRoleStep(input)
    return new WorkflowResponse({ assignment })
  },
)
