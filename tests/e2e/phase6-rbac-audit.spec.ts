import { randomUUID } from "node:crypto"
import { existsSync } from "node:fs"
import { expect, test, type APIRequestContext, type Page } from "@playwright/test"

for (const path of [".env", "apps/backend/.env", "apps/storefront/.env.local"]) {
  if (existsSync(path)) {
    process.loadEnvFile(path)
  }
}

const backendUrl =
  process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ?? "http://127.0.0.1:9000"
const ownerEmail = process.env.LOCAL_OWNER_EMAIL
const ownerPassword = process.env.LOCAL_OWNER_PASSWORD

async function signInAdminApi(
  request: APIRequestContext,
  email: string,
  password: string,
) {
  const response = await request.post(`${backendUrl}/auth/user/emailpass`, {
    data: { email, password },
  })
  expect(response.ok(), await response.text()).toBeTruthy()
  const { token } = (await response.json()) as { token?: string }
  if (!token) {
    throw new Error(`Admin login for "${email}" did not return a JWT token.`)
  }
  return token
}

async function signInAdminUi(page: Page, email: string, password: string) {
  await page.goto(`${backendUrl}/app/login`, {
    waitUntil: "domcontentloaded",
    timeout: 45_000,
  })
  await expect(page.getByText("Welcome to Medusa", { exact: true })).toHaveCount(0)
  await expect(page.getByLabel("Luxe & Lace")).toBeVisible({ timeout: 20_000 })
  await page.getByRole("textbox", { name: "Email" }).fill(email)
  await page.getByPlaceholder("Password").fill(password)
  await page.getByRole("button", { name: "Continue with Email" }).click()
  await expect(page).not.toHaveURL(/\/app\/login(?:[/?#]|$)/, {
    timeout: 30_000,
  })
}

async function createInvitedStaffUser(
  request: APIRequestContext,
  ownerToken: string,
) {
  const suffix = randomUUID().slice(0, 8)
  const email = `e2e-staff-${suffix}@luxe-lace.test`
  const password = `Phase6-${randomUUID()}!`

  const inviteResponse = await request.post(`${backendUrl}/admin/invites`, {
    headers: { authorization: `Bearer ${ownerToken}` },
    data: { email },
  })
  expect(inviteResponse.ok(), await inviteResponse.text()).toBeTruthy()
  const { invite } = (await inviteResponse.json()) as {
    invite?: { id: string; token: string }
  }
  if (!invite?.id || !invite.token) {
    throw new Error("Admin invite creation did not return invite id/token.")
  }

  const registerResponse = await request.post(
    `${backendUrl}/auth/user/emailpass/register`,
    {
      data: { email, password },
    },
  )
  expect(registerResponse.ok(), await registerResponse.text()).toBeTruthy()
  const { token: registrationToken } = (await registerResponse.json()) as {
    token?: string
  }
  if (!registrationToken) {
    throw new Error("User emailpass registration did not return a token.")
  }

  const acceptResponse = await request.post(
    `${backendUrl}/admin/invites/accept?token=${encodeURIComponent(invite.token)}`,
    {
      headers: { authorization: `Bearer ${registrationToken}` },
      data: {
        email,
        first_name: "E2E",
        last_name: `Staff ${suffix}`,
      },
    },
  )
  expect(acceptResponse.ok(), await acceptResponse.text()).toBeTruthy()
  const { user } = (await acceptResponse.json()) as {
    user?: { id: string; email: string }
  }
  if (!user?.id) {
    throw new Error("Invite acceptance did not return a created user.")
  }

  return {
    id: user.id,
    email,
    password,
    displayName: `E2E Staff ${suffix}`,
    inviteId: invite.id,
  }
}

test.describe("Phase 6a RBAC and Audit Log", () => {
  test.beforeEach(() => {
    test.setTimeout(60_000)
  })

  test("Owner manages roles via Team access UI and Audit log records Admin actions", async ({
    page,
    request,
  }) => {
    if (!ownerEmail || !ownerPassword) {
      throw new Error("Local owner credentials are required for Phase 6 E2E.")
    }

    const ownerToken = await signInAdminApi(request, ownerEmail, ownerPassword)
    const suffix = randomUUID().slice(0, 8)
    const roleName = `E2E Look Viewer ${suffix}`
    const updatedDescription = `Read lookbook entries (${suffix})`
    let createdRoleId: string | null = null

    try {
      await signInAdminUi(page, ownerEmail, ownerPassword)
      await page.goto(`${backendUrl}/app/settings/team-access`, {
        waitUntil: "domcontentloaded",
      })

      await expect(
        page.getByRole("heading", { name: "Team access" }),
      ).toBeVisible({ timeout: 20_000 })

      const rolesTable = page.locator("table")
      await expect(rolesTable.getByText("Owner", { exact: true })).toBeVisible()
      await expect(rolesTable.getByText("Staff", { exact: true })).toBeVisible()
      await expect(rolesTable.getByText("Support", { exact: true })).toBeVisible()

      await page.getByRole("button", { name: "Create custom role" }).click()
      await page.getByLabel("Role name").fill(roleName)
      await page.getByLabel("Description").fill(`Initial look viewer ${suffix}`)

      const lookGroup = page.locator("details").filter({
        has: page.locator("summary > span").getByText("Look", { exact: true }),
      })
      await lookGroup.locator("summary").click()
      await lookGroup.getByRole("checkbox", { name: "View" }).click()

      await page.getByRole("button", { name: "Create role" }).click()

      const createdRow = page.locator("tr", { hasText: roleName })
      await expect(createdRow).toBeVisible({ timeout: 15_000 })
      await expect(createdRow.getByText("Custom", { exact: true })).toBeVisible()

      const rolesListRes = await request.get(
        `${backendUrl}/admin/admin-access/roles`,
        { headers: { authorization: `Bearer ${ownerToken}` } },
      )
      expect(rolesListRes.ok()).toBeTruthy()
      const { roles } = (await rolesListRes.json()) as {
        roles: { id: string; name: string }[]
      }
      createdRoleId =
        roles.find((candidate) => candidate.name === roleName)?.id ?? null
      expect(createdRoleId).toBeTruthy()

      await createdRow.getByRole("button", { name: "Edit" }).click()
      await page.getByLabel("Description").fill(updatedDescription)
      await page.getByRole("button", { name: "Save role" }).click()
      await expect(
        page.locator("tr", { hasText: roleName }).getByText(updatedDescription),
      ).toBeVisible({ timeout: 15_000 })

      await page.getByRole("tab", { name: "Audit log" }).click()
      await expect(
        page.getByRole("heading", { name: "Audit log" }),
      ).toBeVisible()
      await page.getByRole("button", { name: "Refresh log" }).click()

      const auditRows = page.locator("tbody tr")
      await expect(auditRows.first()).toBeVisible({ timeout: 15_000 })
      await expect(
        page.getByText(/Succeeded · 200/).first(),
      ).toBeVisible()

      await page.getByRole("tab", { name: "Roles" }).click()
      page.once("dialog", (dialog) => dialog.accept())
      await page
        .locator("tr", { hasText: roleName })
        .getByRole("button", { name: "Delete" })
        .click()
      await expect(page.locator("tr", { hasText: roleName })).toHaveCount(0, {
        timeout: 15_000,
      })
      createdRoleId = null
    } finally {
      if (createdRoleId) {
        await request
          .delete(
            `${backendUrl}/admin/admin-access/roles/${encodeURIComponent(createdRoleId)}`,
            { headers: { authorization: `Bearer ${ownerToken}` } },
          )
          .catch(() => {})
      }
    }
  })

  test("Staff cannot reach Owner-only screens or APIs and denials are logged in Audit log", async ({
    browser,
    page: ownerPage,
    request,
  }, testInfo) => {
    if (!ownerEmail || !ownerPassword) {
      throw new Error("Local owner credentials are required for Phase 6 E2E.")
    }

    const ownerToken = await signInAdminApi(request, ownerEmail, ownerPassword)
    const staffUser = await createInvitedStaffUser(request, ownerToken)
    const viewport =
      ownerPage.viewportSize() ??
      (testInfo.project.name === "mobile"
        ? { width: 390, height: 844 }
        : { width: 1440, height: 900 })

    const rolesRes = await request.get(`${backendUrl}/admin/admin-access/roles`, {
      headers: { authorization: `Bearer ${ownerToken}` },
    })
    expect(rolesRes.ok()).toBeTruthy()
    const { roles } = (await rolesRes.json()) as {
      roles: { id: string; slug: string }[]
    }
    const staffRoleId = roles.find((role) => role.slug === "staff")?.id
    if (!staffRoleId) {
      throw new Error("Built-in Staff role was not found.")
    }

    const staffContext = await browser.newContext({ viewport })
    try {
      await signInAdminUi(ownerPage, ownerEmail, ownerPassword)
      await ownerPage.goto(
        `${backendUrl}/app/settings/users/${encodeURIComponent(staffUser.id)}`,
        { waitUntil: "domcontentloaded" },
      )
      await expect(
        ownerPage.getByRole("heading", { name: "Admin access" }),
      ).toBeVisible({ timeout: 20_000 })

      const roleTrigger = ownerPage.getByRole("combobox").filter({
        hasText: "Choose a role",
      })
      await expect(roleTrigger).toBeVisible({ timeout: 15_000 })
      await roleTrigger.click()
      await ownerPage.getByRole("option", { name: "Staff", exact: true }).click()
      await ownerPage.getByRole("button", { name: "Add role" }).click()
      await expect(ownerPage.getByText("Role added.")).toBeVisible({
        timeout: 15_000,
      })
      await expect(
        ownerPage.getByRole("button", { name: "Remove Staff role" }),
      ).toBeVisible()

      const staffPage = await staffContext.newPage()
      await signInAdminUi(staffPage, staffUser.email, staffUser.password)

      await staffPage.goto(`${backendUrl}/app/looks`, {
        waitUntil: "domcontentloaded",
      })
      await expect(
        staffPage.getByRole("heading", { name: "Looks" }),
      ).toBeVisible({ timeout: 20_000 })

      await staffPage.goto(`${backendUrl}/app/settings/team-access`, {
        waitUntil: "domcontentloaded",
      })
      await expect(
        staffPage.getByText(
          "Role and activity settings are available to Luxe Admin owners.",
        ),
      ).toBeVisible({ timeout: 15_000 })
      await expect(
        staffPage.getByRole("button", { name: "Create custom role" }),
      ).toHaveCount(0)

      await staffPage.goto(`${backendUrl}/app/settings/storefront`, {
        waitUntil: "domcontentloaded",
      })
      await expect(
        staffPage.getByText(/Could not load storefront settings/),
      ).toBeVisible({ timeout: 15_000 })

      await staffPage.goto(`${backendUrl}/app/luxe-payments`, {
        waitUntil: "domcontentloaded",
      })
      await expect(
        staffPage.getByText(/Could not load payment activity/),
      ).toBeVisible({ timeout: 15_000 })

      const staffToken = await signInAdminApi(
        staffPage.request,
        staffUser.email,
        staffUser.password,
      )
      for (const restrictedPath of [
        "/admin/admin-access/roles",
        "/admin/users",
        "/admin/audit-log",
      ]) {
        const res = await staffPage.request.get(
          `${backendUrl}${restrictedPath}`,
          { headers: { authorization: `Bearer ${staffToken}` } },
        )
        expect(res.status()).toBe(403)
      }

      await ownerPage.goto(`${backendUrl}/app/settings/team-access`, {
        waitUntil: "domcontentloaded",
      })
      await ownerPage.getByRole("tab", { name: "Audit log" }).click()
      await ownerPage.getByRole("button", { name: "Refresh log" }).click()

      const deniedRow = ownerPage
        .locator("tbody tr", { hasText: staffUser.displayName })
        .filter({ hasText: "Denied · 403" })
        .first()
      await expect(deniedRow).toBeVisible({ timeout: 15_000 })
    } finally {
      await staffContext.close().catch(() => {})
      await request
        .delete(
          `${backendUrl}/admin/admin-access/users/${encodeURIComponent(staffUser.id)}/roles/${encodeURIComponent(staffRoleId)}`,
          { headers: { authorization: `Bearer ${ownerToken}` } },
        )
        .catch(() => {})
      await request
        .delete(`${backendUrl}/admin/users/${encodeURIComponent(staffUser.id)}`, {
          headers: { authorization: `Bearer ${ownerToken}` },
        })
        .catch(() => {})
    }
  })
})
