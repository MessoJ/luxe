import { defineWidgetConfig } from "@medusajs/admin-sdk";
import { Badge, Button, Container, Heading, Select } from "@medusajs/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useParams } from "react-router-dom";
import { sdk } from "../lib/sdk";

type Role = {
  id: string;
  name: string;
  slug: string;
  description: string;
  permission_keys: string[];
  is_system: boolean;
};
type Assignment = { id: string; role: Role };

const UserRoleAccess = () => {
  const { id: userId } = useParams();
  const queryClient = useQueryClient();
  const [roleId, setRoleId] = useState("");
  const [notice, setNotice] = useState("");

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
      sdk.client.fetch<{ roles: Role[] }>("/admin/admin-access/roles"),
  });
  const assignmentsQuery = useQuery({
    queryKey: ["luxe-admin-user-roles", userId],
    enabled: canManage && Boolean(userId),
    queryFn: () =>
      sdk.client.fetch<{ assignments: Assignment[] }>(
        `/admin/admin-access/users/${encodeURIComponent(userId!)}/roles`,
      ),
  });

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["luxe-admin-access-roles"] }),
      queryClient.invalidateQueries({
        queryKey: ["luxe-admin-user-roles", userId],
      }),
    ]);
  };
  const assignRole = useMutation({
    mutationFn: () =>
      sdk.client.fetch(
        `/admin/admin-access/users/${encodeURIComponent(userId!)}/roles`,
        { method: "POST", body: { role_id: roleId } },
      ),
    onSuccess: async () => {
      setRoleId("");
      setNotice("Role added.");
      await refresh();
    },
    onMutate: () => setNotice(""),
  });
  const removeRole = useMutation({
    mutationFn: (assignedRoleId: string) =>
      sdk.client.fetch(
        `/admin/admin-access/users/${encodeURIComponent(userId!)}/roles/${encodeURIComponent(assignedRoleId)}`,
        { method: "DELETE" },
      ),
    onSuccess: async () => {
      setNotice("Role removed.");
      await refresh();
    },
    onMutate: () => setNotice(""),
  });

  if (accessQuery.isPending) {
    return (
      <Container className="divide-y p-0">
        <div className="px-6 py-5">
          <Heading level="h2">Admin access</Heading>
          <p className="mt-1 text-sm text-ui-fg-subtle">Loading role access…</p>
        </div>
      </Container>
    );
  }

  const availableRoles = (rolesQuery.data?.roles ?? []).filter(
    (role) =>
      !assignmentsQuery.data?.assignments.some(
        (assignment) => assignment.role.id === role.id,
      ),
  );

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-5">
        <Heading level="h2">Admin access</Heading>
        <p className="mt-1 max-w-2xl text-sm text-ui-fg-subtle">
          Roles determine what this person can view and change in the store.
        </p>
      </div>

      {accessQuery.isError && (
        <p className="px-6 py-5 text-sm text-ui-fg-error" role="alert">
          Could not check access settings. Refresh the page to try again.
        </p>
      )}
      {accessQuery.isSuccess && !canManage && (
        <p className="px-6 py-5 text-sm text-ui-fg-subtle">
          Only Luxe Admin owners can change roles.
        </p>
      )}

      {canManage && (
        <div className="grid gap-6 px-6 py-5 lg:grid-cols-[minmax(0,1fr)_minmax(260px,0.75fr)]">
          <section aria-labelledby="assigned-roles-heading">
            <h3 id="assigned-roles-heading" className="text-sm font-medium">
              Assigned roles
            </h3>
            {assignmentsQuery.isPending && (
              <p className="mt-3 text-sm text-ui-fg-subtle">
                Loading assigned roles…
              </p>
            )}
            {assignmentsQuery.isError && (
              <p className="mt-3 text-sm text-ui-fg-error" role="alert">
                Could not load this person’s roles. Refresh to try again.
              </p>
            )}
            {assignmentsQuery.isSuccess && (
              <>
                {assignmentsQuery.data.assignments.length > 0 ? (
                  <ul className="mt-2 divide-y divide-ui-border-base">
                    {assignmentsQuery.data.assignments.map(({ id, role }) => (
                      <li
                        className="flex flex-wrap items-start justify-between gap-3 py-3"
                        key={id}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-medium">
                              {role.name}
                            </span>
                            {role.slug === "owner" && (
                              <Badge color="blue">Full access</Badge>
                            )}
                          </div>
                          <p className="mt-1 text-sm text-ui-fg-subtle">
                            {role.description}
                          </p>
                        </div>
                        <Button
                          size="small"
                          variant="secondary"
                          disabled={removeRole.isPending}
                          onClick={() => {
                            if (
                              role.slug !== "owner" ||
                              window.confirm(
                                `Remove the Owner role? ${role.name} will lose full Admin access.`,
                              )
                            ) {
                              removeRole.mutate(role.id);
                            }
                          }}
                          aria-label={`Remove ${role.name} role`}
                        >
                          Remove
                        </Button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-ui-fg-subtle">
                    No Admin role is assigned. Add one to give this person store
                    access.
                  </p>
                )}
              </>
            )}
          </section>

          <section aria-labelledby="add-role-heading">
            <h3 id="add-role-heading" className="text-sm font-medium">
              Add a role
            </h3>
            <p className="mt-1 text-sm text-ui-fg-subtle">
              Choose an existing role for this person.
            </p>
            {rolesQuery.isPending ? (
              <p className="mt-3 text-sm text-ui-fg-subtle">Loading roles…</p>
            ) : rolesQuery.isError ? (
              <p className="mt-3 text-sm text-ui-fg-error" role="alert">
                Could not load roles. Refresh to try again.
              </p>
            ) : assignmentsQuery.isPending ? (
              <p className="mt-3 text-sm text-ui-fg-subtle">
                Loading this teammate’s current roles…
              </p>
            ) : assignmentsQuery.isError ? (
              <p className="mt-3 text-sm text-ui-fg-error" role="alert">
                Current roles could not be loaded. Refresh before adding
                another.
              </p>
            ) : availableRoles.length === 0 ? (
              <p className="mt-3 text-sm text-ui-fg-subtle">
                This teammate already has every available role.
              </p>
            ) : (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Select
                  value={roleId || undefined}
                  onValueChange={setRoleId}
                  disabled={assignRole.isPending}
                >
                  <Select.Trigger className="min-w-48 flex-1">
                    <Select.Value placeholder="Choose a role" />
                  </Select.Trigger>
                  <Select.Content>
                    {availableRoles.map((role) => (
                      <Select.Item key={role.id} value={role.id}>
                        {role.name}
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select>
                <Button
                  disabled={!roleId || assignRole.isPending}
                  isLoading={assignRole.isPending}
                  onClick={() => assignRole.mutate()}
                >
                  Add role
                </Button>
              </div>
            )}
          </section>

          {notice && (
            <p
              className="text-sm text-ui-fg-subtle lg:col-span-2"
              role="status"
            >
              {notice}
            </p>
          )}
          {(assignRole.isError || removeRole.isError) && (
            <p className="text-sm text-ui-fg-error lg:col-span-2" role="alert">
              {assignRole.error?.message ??
                removeRole.error?.message ??
                "Could not update role access."}
            </p>
          )}
        </div>
      )}
    </Container>
  );
};

export const config = defineWidgetConfig({ zone: "user.details.after" });
export default UserRoleAccess;
