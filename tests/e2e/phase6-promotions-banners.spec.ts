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
const storefrontUrl = process.env.E2E_STOREFRONT_URL ?? "http://localhost:18000"
const ownerEmail = process.env.LOCAL_OWNER_EMAIL
const ownerPassword = process.env.LOCAL_OWNER_PASSWORD

async function signInAdminApi(request: APIRequestContext) {
  if (!ownerEmail || !ownerPassword) {
    throw new Error("Local owner credentials are required for Phase 6b E2E.")
  }
  const response = await request.post(`${backendUrl}/auth/user/emailpass`, {
    data: { email: ownerEmail, password: ownerPassword },
  })
  expect(response.ok(), await response.text()).toBeTruthy()
  const { token } = (await response.json()) as { token?: string }
  if (!token) throw new Error("Admin login did not return a JWT token.")
  return token
}

async function signInAdminUi(page: Page) {
  if (!ownerEmail || !ownerPassword) {
    throw new Error("Local owner credentials are required for Phase 6b E2E.")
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

function toDatetimeLocal(date: Date) {
  const offsetMs = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16)
}

test.describe("Phase 6b Scheduled Content Blocks and Promotions", () => {
  test.beforeEach(() => {
    test.setTimeout(90_000)
  })

  test("seeded announcement bar shows and Admin-scheduled banner renders only within its active window", async ({
    page,
    request,
  }) => {
    const ownerToken = await signInAdminApi(request)
    const suffix = randomUUID().slice(0, 8)
    const bannerTitle = `Phase6 Scheduled Banner ${suffix}`
    const bannerBody = `Limited silk offer active now (${suffix})`
    let createdBlockId: string | null = null

    try {
      await page.goto(`${storefrontUrl}/ke`, { waitUntil: "networkidle" })
      await expect(page.getByTestId("announcement-bar")).toContainText(
        "Free standard delivery over KES 5,000",
      )

      await signInAdminUi(page)
      await page.goto(`${backendUrl}/app/content-blocks`, {
        waitUntil: "domcontentloaded",
      })
      await expect(
        page.getByRole("heading", { name: "Banners & sales" }),
      ).toBeVisible({ timeout: 20_000 })

      await page.getByRole("button", { name: "New banner" }).click()
      await page.getByLabel("Headline / Label").fill(bannerTitle)
      await page.getByLabel("Message shown to shoppers").fill(bannerBody)
      const now = Date.now()
      await page
        .getByLabel("Show starting (optional)")
        .fill(toDatetimeLocal(new Date(now - 5 * 60_000)))
      await page
        .getByLabel("Stop showing after (optional)")
        .fill(toDatetimeLocal(new Date(now + 15 * 60_000)))
      await page.getByRole("button", { name: "Save banner" }).click()

      const adminBlockCard = page
        .getByTestId("admin-content-block")
        .filter({ hasText: bannerTitle })
      await expect(adminBlockCard).toBeVisible({ timeout: 15_000 })
      createdBlockId = await adminBlockCard.getAttribute("data-block-id")
      expect(createdBlockId).toBeTruthy()

      await page.goto(`${storefrontUrl}/ke`, { waitUntil: "networkidle" })
      await expect(
        page
          .getByTestId("promo-banner-card")
          .filter({ hasText: bannerTitle }),
      ).toBeVisible({ timeout: 15_000 })

      // Move window to the past via Admin UI -> banner must disappear on reload
      await page.goto(`${backendUrl}/app/content-blocks`, {
        waitUntil: "domcontentloaded",
      })
      const savedCard = page
        .getByTestId("admin-content-block")
        .filter({ hasText: bannerTitle })
      await savedCard.getByRole("button", { name: "Edit" }).click()
      await page
        .getByLabel("Show starting (optional)")
        .fill(toDatetimeLocal(new Date(now - 2 * 3_600_000)))
      await page
        .getByLabel("Stop showing after (optional)")
        .fill(toDatetimeLocal(new Date(now - 60_000)))
      await page.getByRole("button", { name: "Save changes" }).click()
      await expect(
        page
          .getByTestId("admin-content-block")
          .filter({ hasText: bannerTitle })
          .getByText("Expired"),
      ).toBeVisible({ timeout: 15_000 })

      await page.goto(`${storefrontUrl}/ke`, { waitUntil: "networkidle" })
      await expect(
        page
          .getByTestId("promo-banner-card")
          .filter({ hasText: bannerTitle }),
      ).toHaveCount(0)
    } finally {
      if (createdBlockId) {
        await request
          .delete(
            `${backendUrl}/admin/content-blocks/${encodeURIComponent(createdBlockId)}`,
            { headers: { authorization: `Bearer ${ownerToken}` } },
          )
          .catch(() => {})
      }
    }
  })
})
