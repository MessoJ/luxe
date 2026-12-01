import { existsSync } from "node:fs"
import AxeBuilder from "@axe-core/playwright"
import { expect, test } from "@playwright/test"

for (const path of [
  ".env",
  "apps/backend/.env",
  "apps/storefront/.env.local",
]) {
  if (existsSync(path)) {
    process.loadEnvFile(path)
  }
}

const storefrontUrl =
  process.env.E2E_STOREFRONT_URL ?? "http://localhost:8000"

test.describe("Phase 3 axe accessibility", () => {
  for (const route of [
    { name: "search", path: "/ke/search" },
    { name: "catalog", path: "/ke/store" },
  ]) {
    test(`${route.name} has no serious or critical axe violations`, async ({
      page,
    }) => {
      await page.goto(`${storefrontUrl}${route.path}`, {
        waitUntil: "networkidle",
      })
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze()
      const serious = results.violations.filter((violation) =>
        ["serious", "critical"].includes(violation.impact ?? ""),
      )
      expect(
        serious.map((violation) => ({
          id: violation.id,
          impact: violation.impact,
          targets: violation.nodes.map((node) => node.target),
        })),
      ).toEqual([])
    })
  }

  test("PDP has no serious or critical axe violations", async ({ page }) => {
    await page.goto(`${storefrontUrl}/ke/products/cloud-wireless-tshirt-bra`, {
      waitUntil: "networkidle",
    })
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze()
    const serious = results.violations.filter((violation) =>
      ["serious", "critical"].includes(violation.impact ?? ""),
    )
    expect(
      serious.map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        targets: violation.nodes.map((node) => node.target),
      })),
    ).toEqual([])
  })
})
