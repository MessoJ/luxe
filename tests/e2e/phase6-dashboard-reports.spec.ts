import { randomUUID } from "node:crypto"
import { existsSync } from "node:fs"
import { expect, test, type APIRequestContext, type Page } from "@playwright/test"

for (const path of [".env", "apps/backend/.env", "apps/storefront/.env.local"]) {
  if (existsSync(path)) {
    process.loadEnvFile(path)
  }
}

const backendUrl =
  process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ?? "http://192.168.18.9:9002"
const ownerEmail = process.env.LOCAL_OWNER_EMAIL
const ownerPassword = process.env.LOCAL_OWNER_PASSWORD

async function signInAdminApi(request: APIRequestContext) {
  if (!ownerEmail || !ownerPassword) {
    throw new Error("Local owner credentials are required.")
  }
  const res = await request.post(`${backendUrl}/auth/user/emailpass`, {
    data: { email: ownerEmail, password: ownerPassword },
  })
  expect(res.ok(), await res.text()).toBeTruthy()
  const { token } = (await res.json()) as { token?: string }
  if (!token) throw new Error("Admin login failed.")
  return token
}

async function signInAdminUi(page: Page) {
  if (!ownerEmail || !ownerPassword) {
    throw new Error("Local owner credentials are required.")
  }
  await page.goto(`${backendUrl}/app/login`, {
    waitUntil: "domcontentloaded",
    timeout: 45_000,
  })
  await expect(page.getByLabel("Luxe & Lace")).toBeVisible({ timeout: 20_000 })
  await page.getByRole("textbox", { name: "Email" }).fill(ownerEmail)
  await page.getByPlaceholder("Password").fill(ownerPassword)
  await page.getByRole("button", { name: "Continue with Email" }).click()
  await expect(page).not.toHaveURL(/\/app\/login(?:[/?#]|$)/, {
    timeout: 30_000,
  })
}

test.describe("Phase 6d/6e Admin Dashboard, Campaign Reports & Non-Technical UX", () => {
  test.beforeEach(() => {
    test.setTimeout(90_000)
  })

  test("renders live DB dashboard metrics, campaign ad spend CSV upload, and upgraded non-technical Admin screens", async ({
    page,
    request,
  }) => {
    const ownerToken = await signInAdminApi(request)
    const suffix = randomUUID().slice(0, 6)
    const campaignName = `e2e_csv_${suffix}`
    let createdSpendId: string | null = null

    try {
      const dashApi = await request.get(
        `${backendUrl}/admin/analytics/dashboard?days=30`,
        { headers: { authorization: `Bearer ${ownerToken}` } },
      )
      expect(dashApi.ok()).toBeTruthy()
      const { dashboard } = (await dashApi.json()) as {
        dashboard: {
          summary: {
            total_revenue_kes: number
            order_count: number
            abandoned_carts_count: number
            return_rate_percent: number
          }
        }
      }

      await signInAdminUi(page)
      await page.goto(`${backendUrl}/app/luxe-dashboard`, {
        waitUntil: "domcontentloaded",
      })
      await expect(
        page.getByRole("heading", { name: "Store overview" }),
      ).toBeVisible({ timeout: 20_000 })

      const kpiGrid = page.getByTestId("dashboard-kpi-grid")
      await expect(kpiGrid).toBeVisible()
      await expect(kpiGrid).toContainText(
        `${dashboard.summary.order_count} active orders`,
      )
      await expect(kpiGrid).toContainText(
        `${dashboard.summary.return_rate_percent}%`,
      )

      // Quick navigation shortcut reaches Campaigns & ROAS cleanly
      await page.goto(`${backendUrl}/app/marketing`, {
        waitUntil: "domcontentloaded",
      })
      await expect(
        page.getByRole("heading", { name: "Campaigns & ROAS" }),
      ).toBeVisible({ timeout: 20_000 })

      await page
        .getByPlaceholder(/2026-12-08,meta/)
        .fill(`2026-12-08,tiktok,${campaignName},1500,E2E CSV upload`)
      await page.getByRole("button", { name: "Import CSV rows" }).click()

      await expect(
        page
          .getByTestId("campaign-report-row")
          .filter({ hasText: campaignName }),
      ).toBeVisible({ timeout: 15_000 })

      const campRes = await request.get(
        `${backendUrl}/admin/marketing/campaigns`,
        { headers: { authorization: `Bearer ${ownerToken}` } },
      )
      const { ad_spend_entries } = (await campRes.json()) as {
        ad_spend_entries: { id: string; campaign: string }[]
      }
      createdSpendId =
        ad_spend_entries.find((e) => e.campaign === campaignName)?.id ?? null

      // Owner-only Marketing & pixels setup renders cleanly
      await page.goto(`${backendUrl}/app/settings/marketing`, {
        waitUntil: "domcontentloaded",
      })
      await expect(
        page.getByRole("heading", { name: "Marketing & pixels" }),
      ).toBeVisible({ timeout: 20_000 })
      await expect(
        page.getByRole("button", { name: "Save marketing settings" }),
      ).toBeVisible()
    } finally {
      if (createdSpendId) {
        await request
          .delete(
            `${backendUrl}/admin/marketing/ad-spend/${encodeURIComponent(createdSpendId)}`,
            { headers: { authorization: `Bearer ${ownerToken}` } },
          )
          .catch(() => {})
      }
    }
  })
})
