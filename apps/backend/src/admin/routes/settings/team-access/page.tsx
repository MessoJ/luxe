import { defineRouteConfig } from "@medusajs/admin-sdk";
import {
  Badge,
  Button,
  Checkbox,
  Container,
  Heading,
  Input,
  Tabs,
} from "@medusajs/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  LuxePageHeader,
  LuxeSectionTabs,
  SETTINGS_WORKSPACE_TABS,
} from "../../../components/luxe-admin-ui";
import { sdk } from "../../../lib/sdk";

type Role = {
  id: string;
  name: string;
  slug: string;
  description: string;
  permission_keys: string[];
  is_system: boolean;
};

type AuditEvent = {
  id: string;
  actor_id: string | null;
  action: string;
  outcome: string;
  status_code: number;
  created_at: string;
};
type TeamUser = {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
};

const prettyPermissionGroup = (value: string) =>
  value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

const prettyPermissionAction = (value: string) =>
  ({
    read: "View",
    create: "Create",
    update: "Edit",
    delete: "Delete",
    cancel: "Cancel",
    fulfill: "Fulfil",
    refund: "Refund",
    approve: "Approve",
    refuse: "Refuse",
    reconcile: "Reconcile",
    moderate: "Moderate",
    resolve: "Resolve",
    manage: "Manage",
  })[value] ?? prettyPermissionGroup(value);

const permissionArea = (resource: string) => {
  const areaByResource: Record<string, string> = {
    admin: "Team & settings",
    admin_access: "Team & settings",
    api_key: "Team & settings",
    invite: "Team & settings",
    user: "Team & settings",
    audit_log: "Activity",
    profile: "Profile",
    store: "Store setup",
    region: "Store setup",
    product: "Products",
    product_category: "Products",
    product_collection: "Products",
    product_option: "Products",
    product_variant: "Products",
    inventory_item: "Inventory",
    inventory_level: "Inventory",
    stock_location: "Inventory",
    order: "Orders & payments",
    payment: "Orders & payments",
    customer: "Customers",
    customer_data_request: "Customers",
    fulfillment: "Fulfilment & returns",
    return: "Fulfilment & returns",
    shipment: "Fulfilment & returns",
    promotion: "Promotions",
    campaign: "Promotions",
    review: "Reviews",
    look: "Content",
    media_asset: "Content",
    storefront_settings: "Storefront",
    search_analytics: "Search",
    search_history: "Search",
    wishlist: "Wishlist",
    content_block: "Content & banners",
    sale_schedule: "Promotions",
    marketing_settings: "Marketing & pixels",
    marketing_report: "Campaigns & ROAS",
    dashboard: "Store overview",
  };
  return areaByResource[resource] ?? prettyPermissionGroup(resource);
};

const roleAccessSummary = (role: Role) => {
  if (role.permission_keys.includes("*")) return "All Admin areas";
  const areas = [
    ...new Set(
      role.permission_keys.map((permission) =>
        permissionArea(permission.split(":")[0]),
      ),
    ),
  ];
  const visibleAreas = areas.slice(0, 3).join(", ");
  return areas.length > 3
    ? `${visibleAreas} + ${areas.length - 3} more`
    : visibleAreas;
};

const auditActionLabel = (action: string) => {
  const [method, ...pathParts] = action.split(" ");
  const verb =
    method === "GET"
      ? "Viewed"
      : method === "DELETE"
        ? "Removed"
        : method === "PATCH" || method === "PUT"
          ? "Updated"
          : "Changed";
  const resource = pathParts
    .join(" ")
    .split("?")[0]
    .split("/")
    .filter(Boolean)
    .filter((part) => part !== "admin")
    .filter((part) => !/^[a-z]+_[a-z0-9]+$/i.test(part))
    .map(prettyPermissionGroup)
    .join(" · ");
  return resource ? `${verb} ${resource}` : `${verb} Admin data`;
};

const TeamAccessPage = () => {
  const queryClient = useQueryClient();
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);
  const [isCreatingRole, setIsCreatingRole] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [permissions, setPermissions] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState("roles");

  const accessQuery = useQuery({
    queryKey: ["luxe-admin-access-me"],
    queryFn: () =>
      sdk.client.fetch<{ permissions: string[] }>("/admin/admin-access/me"),
  });
  const canManage =
    accessQuery.data?.permissions.some(
      (permission) =>
        permission === "*" || permission === "admin_access:manage",
    ) ?? false;
  const rolesQuery = useQuery({
    queryKey: ["luxe-admin-access-roles"],
    enabled: canManage,
    queryFn: () =>
      sdk.client.fetch<{ roles: Role[]; permissions: string[] }>(
        "/admin/admin-access/roles",
      ),
  });
  const auditQuery = useQuery({
    queryKey: ["luxe-admin-audit-events"],
    enabled: canManage && activeTab === "audit",
    queryFn: () =>
      sdk.client.fetch<{ audit_events: AuditEvent[]; count: number }>(
        "/admin/audit-log?limit=50",
      ),
  });
  const usersQuery = useQuery({
    queryKey: ["luxe-admin-team-users"],
    enabled: canManage && activeTab === "audit",
    queryFn: () =>
      sdk.client.fetch<{ users: TeamUser[] }>("/admin/users?limit=100"),
  });

  const roles = rolesQuery.data?.roles ?? [];
  const permissionGroups = useMemo(() => {
    const available = new Set(accessQuery.data?.permissions ?? []);
    const permittedCatalog = (rolesQuery.data?.permissions ?? []).filter(
      (permission) => available.has("*") || available.has(permission),
    );
    const grouped = permittedCatalog.reduce<Record<string, string[]>>(
      (current, permission) => {
        const group = permission.split(":")[0];
        (current[group] ??= []).push(permission);
        return current;
      },
      {},
    );
    return Object.entries(grouped).sort(([left], [right]) =>
      left.localeCompare(right),
    );
  }, [accessQuery.data?.permissions, rolesQuery.data?.permissions]);

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["luxe-admin-access-roles"] }),
      queryClient.invalidateQueries({ queryKey: ["luxe-admin-audit-events"] }),
    ]);
  };

  const clearEditor = () => {
    setEditingRoleId(null);
    setIsCreatingRole(false);
    setName("");
    setDescription("");
    setPermissions([]);
  };

  const saveRole = useMutation({
    mutationFn: () =>
      sdk.client.fetch(
        editingRoleId
          ? `/admin/admin-access/roles/${encodeURIComponent(editingRoleId)}`
          : "/admin/admin-access/roles",
        {
          method: "POST",
          body: {
            name: name.trim(),
            slug: roleSlug,
            description: description.trim(),
            permission_keys: permissions,
          },
        },
      ),
    onSuccess: async () => {
      clearEditor();
      await refresh();
    },
  });

  const deleteRole = useMutation({
    mutationFn: (roleId: string) =>
      sdk.client.fetch(
        `/admin/admin-access/roles/${encodeURIComponent(roleId)}`,
        { method: "DELETE" },
      ),
    onSuccess: refresh,
  });

  const beginEdit = (role: Role) => {
    setEditingRoleId(role.id);
    setIsCreatingRole(false);
    setName(role.name);
    setDescription(role.description);
    setPermissions(role.permission_keys);
    saveRole.reset();
  };

  const beginCreate = () => {
    saveRole.reset();
    clearEditor();
    setIsCreatingRole(true);
  };

  const events = auditQuery.data?.audit_events ?? [];
  const usersById = useMemo(
    () =>
      new Map(
        (usersQuery.data?.users ?? []).map((user) => [
          user.id,
          [user.first_name, user.last_name].filter(Boolean).join(" ") ||
            user.email,
        ]),
      ),
    [usersQuery.data?.users],
  );
  const roleSlug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

  return (
    <Container className="divide-y p-0 pb-24 sm:pb-6">
      <LuxePageHeader
        title="Team access"
        description="Set what teammates can do, then assign roles from Settings → Users."
      />
      <LuxeSectionTabs label="Settings workspace" items={SETTINGS_WORKSPACE_TABS} />

      {accessQuery.isPending && (
        <p className="px-6 py-8 text-sm text-ui-fg-subtle">
          Checking your access…
        </p>
      )}
      {accessQuery.isError && (
        <p className="px-6 py-8 text-sm text-ui-fg-error" role="alert">
          Could not load your access. Refresh the page to try again.
        </p>
      )}
      {accessQuery.isSuccess && !canManage && (
        <p className="px-6 py-8 text-sm text-ui-fg-subtle" role="status">
          Role and activity settings are available to Luxe Admin owners.
        </p>
      )}

      {canManage && (
        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          className="px-6 py-5"
        >
          {deleteRole.isError && (
            <p className="mb-4 text-sm text-ui-fg-error" role="alert">
              {deleteRole.error.message}
            </p>
          )}
          <Tabs.List aria-label="Team access settings">
            <Tabs.Trigger value="roles">Roles</Tabs.Trigger>
            <Tabs.Trigger value="audit">Audit log</Tabs.Trigger>
          </Tabs.List>

          <Tabs.Content value="roles" className="pt-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <Heading level="h2">Roles</Heading>
                <p className="mt-1 max-w-2xl text-sm text-ui-fg-subtle">
                  Create roles around the work people do. Assign them from a
                  teammate’s profile in Settings → Users.
                </p>
              </div>
              <Button onClick={beginCreate}>Create custom role</Button>
            </div>

            {rolesQuery.isPending && (
              <p className="py-8 text-sm text-ui-fg-subtle">Loading roles…</p>
            )}
            {rolesQuery.isError && (
              <p className="py-6 text-sm text-ui-fg-error" role="alert">
                Could not load roles. Refresh to try again.
              </p>
            )}

            {rolesQuery.isSuccess && (
              <div className="mt-5 w-full max-w-full overflow-x-auto rounded-lg border border-ui-border-base">
                <table className="w-full text-left text-sm">
                  <thead className="bg-ui-bg-subtle text-ui-fg-subtle">
                    <tr>
                      <th className="px-4 py-3 font-medium">Role</th>
                      <th className="px-4 py-3 font-medium">Access areas</th>
                      <th className="px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ui-border-base">
                    {roles.map((role) => (
                      <tr key={role.id}>
                        <td className="px-4 py-4 align-top">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-ui-fg-base">
                              {role.name}
                            </span>
                            <Badge color={role.is_system ? "blue" : "grey"}>
                              {role.is_system ? "Built in" : "Custom"}
                            </Badge>
                          </div>
                          <p className="mt-1 max-w-lg text-ui-fg-subtle">
                            {role.description}
                          </p>
                        </td>
                        <td className="px-4 py-4 align-top text-ui-fg-subtle">
                          {roleAccessSummary(role)}
                        </td>
                        <td className="px-4 py-4 text-right align-top">
                          {!role.is_system && (
                            <div className="flex justify-end gap-2">
                              <Button
                                size="small"
                                variant="secondary"
                                onClick={() => beginEdit(role)}
                              >
                                Edit
                              </Button>
                              <Button
                                size="small"
                                variant="secondary"
                                disabled={deleteRole.isPending}
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      `Delete ${role.name}? Remove it from all users first.`,
                                    )
                                  )
                                    deleteRole.mutate(role.id);
                                }}
                              >
                                Delete
                              </Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                    {!roles.length && (
                      <tr>
                        <td className="px-4 py-8 text-ui-fg-subtle" colSpan={3}>
                          No roles are available yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {(isCreatingRole || editingRoleId) && (
              <section
                className="mt-6 rounded-lg border border-ui-border-base p-5"
                aria-labelledby="role-editor-heading"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <Heading level="h2">
                      {editingRoleId ? "Edit custom role" : "New custom role"}
                    </Heading>
                    <p className="mt-1 text-sm text-ui-fg-subtle">
                      A custom role can only grant access you already have.
                    </p>
                  </div>
                  <Button variant="secondary" onClick={clearEditor}>
                    Close
                  </Button>
                </div>
                <div className="mt-5 grid gap-4 md:grid-cols-2">
                  <label className="text-sm font-medium">
                    Role name
                    <Input
                      aria-describedby="role-name-help"
                      className="mt-1"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      autoComplete="off"
                    />
                  </label>
                  <label className="text-sm font-medium">
                    Description
                    <Input
                      className="mt-1"
                      value={description}
                      onChange={(event) => setDescription(event.target.value)}
                      autoComplete="off"
                    />
                  </label>
                </div>
                <p
                  id="role-name-help"
                  className="mt-2 text-xs text-ui-fg-subtle"
                >
                  Use a short name teammates will recognize.
                </p>
                <fieldset className="mt-6">
                  <legend className="text-sm font-medium">Allowed work</legend>
                  <p className="mt-1 text-sm text-ui-fg-subtle">
                    Choose the actions this role can take.
                  </p>
                  <div className="mt-4 space-y-2">
                    {permissionGroups.map(([group, keys]) => {
                      const selectedCount = (keys ?? []).filter((permission) =>
                        permissions.includes(permission),
                      ).length;
                      return (
                        <details
                          className="rounded-md border border-ui-border-base px-4 py-3"
                          key={group}
                        >
                          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium">
                            <span>{prettyPermissionGroup(group)}</span>
                            <span className="text-xs font-normal text-ui-fg-subtle">
                              {selectedCount} of {keys?.length ?? 0} selected
                            </span>
                          </summary>
                          <div className="mt-4 grid gap-x-6 gap-y-3 border-t border-ui-border-base pt-4 sm:grid-cols-2 lg:grid-cols-3">
                            {(keys ?? []).map((permission) => (
                              <label
                                className="flex items-center gap-2 text-sm"
                                key={permission}
                              >
                                <Checkbox
                                  checked={permissions.includes(permission)}
                                  onCheckedChange={(checked) =>
                                    setPermissions((current) =>
                                      checked
                                        ? [...new Set([...current, permission])]
                                        : current.filter(
                                            (item) => item !== permission,
                                          ),
                                    )
                                  }
                                />
                                <span>
                                  {prettyPermissionAction(
                                    permission.split(":")[1] ?? permission,
                                  )}
                                </span>
                              </label>
                            ))}
                          </div>
                        </details>
                      );
                    })}
                  </div>
                </fieldset>
                {(saveRole.isError || deleteRole.isError) && (
                  <p className="mt-4 text-sm text-ui-fg-error" role="alert">
                    {saveRole.error?.message ??
                      deleteRole.error?.message ??
                      "Could not save this role."}
                  </p>
                )}
                <div className="mt-5 flex gap-2">
                  <Button
                    disabled={
                      !name.trim() ||
                      !roleSlug ||
                      !description.trim() ||
                      permissions.length === 0 ||
                      saveRole.isPending
                    }
                    isLoading={saveRole.isPending}
                    onClick={() => saveRole.mutate()}
                  >
                    {editingRoleId ? "Save role" : "Create role"}
                  </Button>
                  <Button variant="secondary" onClick={clearEditor}>
                    Cancel
                  </Button>
                </div>
              </section>
            )}
          </Tabs.Content>

          <Tabs.Content value="audit" className="pt-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <Heading level="h2">Audit log</Heading>
                <p className="mt-1 text-sm text-ui-fg-subtle">
                  Latest {Math.min(events.length, 50)} of{" "}
                  {auditQuery.data?.count ?? 0} recorded actions.
                </p>
              </div>
              <Button
                variant="secondary"
                disabled={auditQuery.isFetching}
                isLoading={auditQuery.isFetching}
                onClick={() => void auditQuery.refetch()}
              >
                Refresh log
              </Button>
            </div>
            {auditQuery.isError && (
              <p className="py-6 text-sm text-ui-fg-error" role="alert">
                Could not load activity. Try refreshing.
              </p>
            )}
            {auditQuery.isPending && (
              <p className="py-8 text-sm text-ui-fg-subtle">
                Loading activity…
              </p>
            )}
            {auditQuery.isSuccess && (
              <div className="mt-5 w-full max-w-full overflow-x-auto rounded-lg border border-ui-border-base">
                <table className="w-full min-w-[540px] text-left text-sm">
                  <thead className="bg-ui-bg-subtle text-ui-fg-subtle">
                    <tr>
                      <th className="px-4 py-3 font-medium">When</th>
                      <th className="px-4 py-3 font-medium">Changed by</th>
                      <th className="px-4 py-3 font-medium">Action</th>
                      <th className="px-4 py-3 font-medium">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ui-border-base">
                    {events.map((event) => (
                      <tr key={event.id}>
                        <td className="whitespace-nowrap px-4 py-3 text-ui-fg-subtle">
                          {new Date(event.created_at).toLocaleString("en-KE", {
                            timeZone: "Africa/Nairobi",
                          })}
                        </td>
                        <td className="px-4 py-3 text-ui-fg-subtle">
                          {!event.actor_id
                            ? "System"
                            : usersQuery.isPending
                              ? "Loading user…"
                              : usersQuery.isError
                                ? "Unavailable"
                                : (usersById.get(event.actor_id) ??
                                  "Unknown user")}
                        </td>
                        <td className="px-4 py-3">
                          {auditActionLabel(event.action)}
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            color={
                              event.outcome === "succeeded"
                                ? "green"
                                : event.outcome === "denied"
                                  ? "orange"
                                  : "red"
                            }
                          >
                            {prettyPermissionGroup(event.outcome)} ·{" "}
                            {event.status_code}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                    {!events.length && (
                      <tr>
                        <td className="px-4 py-8 text-ui-fg-subtle" colSpan={4}>
                          No Admin activity has been recorded yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </Tabs.Content>
        </Tabs>
      )}
    </Container>
  );
};

export const config = defineRouteConfig({
  label: "Team access",
  rank: 90,
  permissions: "admin_access:manage",
});
export default TeamAccessPage;
