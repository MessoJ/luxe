import { existsSync } from "node:fs"
import { expect, test, type APIRequestContext } from "@playwright/test"

for (const path of [".env", "apps/backend/.env", "apps/storefront/.env.local"]) {
  if (existsSync(path)) {
    process.loadEnvFile(path)
  }
}

const backendUrl =
  process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ?? "http://192.168.18.9:9002"
const storefrontUrl = process.env.E2E_STOREFRONT_URL ?? "http://localhost:18000"
const publishableKey =
  process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY ??
  process.env.MEDUSA_PUBLISHABLE_KEY
const ownerEmail = process.env.LOCAL_OWNER_EMAIL
const ownerPassword = process.env.LOCAL_OWNER_PASSWORD

const TRACKER_HOST_PATTERN =
  /connect\.facebook\.net|facebook\.com\/tr|analytics\.tiktok\.com|googletagmanager\.com|google-analytics\.com/i

async function signInOwnerApi(request: APIRequestContext) {
  if (!ownerEmail || !ownerPassword) {
    throw new Error("Local owner credentials are required for Phase 6c/6d E2E.")
  }
  const res = await request.post(`${backendUrl}/auth/user/emailpass`, {
    data: { email: ownerEmail, password: ownerPassword },
  })
  expect(res.ok(), await res.text()).toBeTruthy()
  const { token } = (await res.json()) as { token?: string }
  if (!token) throw new Error("Admin login failed.")
  return token
}

async function getFirstProductHandle(request: APIRequestContext) {
  if (!publishableKey) throw new Error("Publishable key missing.")
  const res = await request.get(`${backendUrl}/store/products?limit=5`, {
    headers: { "x-publishable-api-key": publishableKey },
  })
  expect(res.ok()).toBeTruthy()
  const { products } = (await res.json()) as {
    products: { id: string; handle: string; title: string }[]
  }
  const product = products[0]
  if (!product) throw new Error("No seeded product found.")
  return product
}

test.describe("Phase 6c/6d Cookie Consent, Privacy-Safe Events, and UTM Capture", () => {
  test.beforeEach(() => {
    test.setTimeout(90_000)
  })

  test("emits zero tracking requests before consent or after Reject all, and initializes tags cleanly after Accept all without PII or lingerie names", async ({
    page,
    request,
  }) => {
    const ownerToken = await signInOwnerApi(request)
    const product = await getFirstProductHandle(request)

    const prevRes = await request.get(`${backendUrl}/admin/marketing/settings`, {
      headers: { authorization: `Bearer ${ownerToken}` },
    })
    const prevSettings = prevRes.ok()
      ? ((await prevRes.json()) as { settings: Record<string, unknown> })
          .settings
      : null

    const trackingRequests: string[] = []
    await page.route(TRACKER_HOST_PATTERN, async (route) => {
      trackingRequests.push(route.request().url())
      await route.fulfill({
        status: 200,
        contentType: "application/javascript",
        body: "/* mocked third-party tag */",
      })
    })

    try {
      // Configure ephemeral test pixel IDs for runtime verification and clean up in finally
      await request.post(`${backendUrl}/admin/marketing/settings`, {
        headers: { authorization: `Bearer ${ownerToken}` },
        data: {
          meta_pixel_id: "999000111222",
          tiktok_pixel_id: "CTESTPIXEL6D",
          ga4_measurement_id: "G-TEST6DE2E1",
          google_ads_conversion_id: "AW-999000111",
          google_ads_conversion_label: "lbl6d",
          intimate_apparel_policy_confirmed: true,
        },
      })

      await page.goto(`${storefrontUrl}/ke`, { waitUntil: "networkidle" })
      const banner = page.getByTestId("cookie-consent-banner")
      await expect(banner).toBeVisible()
      await expect(page.getByTestId("consent-reject-all")).toBeVisible()
      await expect(page.getByTestId("consent-accept-all")).toBeVisible()

      // Before consent: zero third-party tracking requests and zero marketing cookies
      expect(trackingRequests).toEqual([])
      const preCookies = (await page.context().cookies()).map((c) => c.name)
      expect(
        preCookies.some((name) =>
          ["_fbp", "_fbc", "_ttp", "_ga"].includes(name),
        ),
      ).toBe(false)

      // Decline all -> zero tracking on reload and product view
      await page.getByTestId("consent-reject-all").click()
      await expect(banner).toBeHidden()
      await page.goto(`${storefrontUrl}/ke/products/${product.handle}`, {
        waitUntil: "networkidle",
      })
      expect(trackingRequests).toEqual([])
      const rejectedEvents = await page.evaluate(
        () =>
          (window as unknown as { __luxeTrackedEvents?: unknown[] })
            .__luxeTrackedEvents ?? [],
      )
      expect(rejectedEvents).toEqual([])

      // Re-open via footer Cookie preferences and accept all -> immediate activation
      await page.getByTestId("open-cookie-preferences").click()
      const modal = page.getByTestId("cookie-consent-modal")
      await expect(modal).toBeVisible()
      await modal.getByRole("button", { name: "Accept all" }).click()
      await expect(modal).toBeHidden()

      // Navigate with UTM params and verify ViewContent + AddToCart + UTM attribution
      await page.goto(
        `${storefrontUrl}/ke/products/${product.handle}?utm_source=meta&utm_campaign=phase6_e2e&fbclid=fb_e2e_123`,
        { waitUntil: "networkidle" },
      )
      await expect
        .poll(() => trackingRequests.length, { timeout: 10_000 })
        .toBeGreaterThanOrEqual(3)

      expect(
        trackingRequests.some((url) => url.includes("connect.facebook.net")),
      ).toBe(true)
      expect(
        trackingRequests.some((url) => url.includes("analytics.tiktok.com")),
      ).toBe(true)
      expect(
        trackingRequests.some((url) => url.includes("googletagmanager.com")),
      ).toBe(true)

      const trackedAfterView = await page.evaluate(
        () =>
          (window as unknown as {
            __luxeTrackedEvents?: Array<{
              name: string
              content_ids: string[]
              value: number
              currency: string
            }>
          }).__luxeTrackedEvents ?? [],
      )
      const viewEvent = trackedAfterView.find((e) => e.name === "ViewContent")
      expect(viewEvent).toBeTruthy()
      expect(viewEvent?.content_ids).toContain(product.id)
      expect(viewEvent?.currency).toBe("KES")
      expect(JSON.stringify(trackedAfterView)).not.toContain(product.title)

      // Excluded intimate/private routes must never fire tracking events
      await page.goto(`${storefrontUrl}/ke/saved`, { waitUntil: "networkidle" })
      const savedEvents = await page.evaluate(
        () =>
          (window as unknown as { __luxeTrackedEvents?: unknown[] })
            .__luxeTrackedEvents ?? [],
      )
      expect(savedEvents).toEqual([])

      // Add a product to bag and verify UTM attribution syncs to cart metadata
      await page.goto(
        `${storefrontUrl}/ke/products/${product.handle}?utm_source=meta&utm_campaign=phase6_e2e&fbclid=fb_e2e_123`,
        { waitUntil: "networkidle" },
      )
      const groupCount = await page.locator("fieldset").count()
      for (let g = 0; g < groupCount; g++) {
        const radios = page.locator("fieldset").nth(g).getByRole("radio")
        const rc = await radios.count()
        for (let r = 0; r < rc; r++) {
          const radio = radios.nth(r)
          if (await radio.isEnabled()) {
            await radio.focus()
            await radio.press("Space")
            break
          }
        }
      }
      await page.getByTestId("add-product-button").click()
      await expect(page.getByTestId("cart-sheet")).toBeVisible({
        timeout: 15_000,
      })

      const cartCookie = (await page.context().cookies(storefrontUrl)).find(
        (c) => c.name === "_medusa_cart_id",
      )?.value
      expect(cartCookie).toBeTruthy()
      if (cartCookie && publishableKey) {
        await expect
          .poll(
            async () => {
              const cartRes = await request.get(
                `${backendUrl}/store/carts/${encodeURIComponent(cartCookie)}?fields=+metadata`,
                { headers: { "x-publishable-api-key": publishableKey } },
              )
              if (!cartRes.ok()) return null
              const { cart } = (await cartRes.json()) as {
                cart: {
                  metadata?: {
                    attribution?: {
                      utm_source?: string
                      utm_campaign?: string
                    }
                  }
                }
              }
              return cart.metadata?.attribution?.utm_source ?? null
            },
            { timeout: 10_000 },
          )
          .toBe("meta")
      }
      const trackedAfterAdd = await page.evaluate(
        () =>
          (window as unknown as {
            __luxeTrackedEvents?: Array<{ name: string }>
          }).__luxeTrackedEvents ?? [],
      )
      expect(trackedAfterAdd.some((e) => e.name === "AddToCart")).toBe(true)

      // Revoking consent immediately suppresses tracking on next navigation
      await page.getByTestId("cart-sheet").press("Escape").catch(() => {})
      await page.getByTestId("open-cookie-preferences").click()
      await page
        .getByTestId("cookie-consent-modal")
        .getByRole("button", { name: "Reject all" })
        .click()
      await expect(page.getByTestId("cookie-consent-modal")).toBeHidden()
      const requestCountBeforeRevokeReload = trackingRequests.length
      await page.goto(`${storefrontUrl}/ke/products/${product.handle}`, {
        waitUntil: "networkidle",
      })
      expect(trackingRequests.length).toBe(requestCountBeforeRevokeReload)
    } finally {
      await request
        .post(`${backendUrl}/admin/marketing/settings`, {
          headers: { authorization: `Bearer ${ownerToken}` },
          data: {
            meta_pixel_id: prevSettings?.meta_pixel_id ?? null,
            tiktok_pixel_id: prevSettings?.tiktok_pixel_id ?? null,
            ga4_measurement_id: prevSettings?.ga4_measurement_id ?? null,
            google_ads_conversion_id:
              prevSettings?.google_ads_conversion_id ?? null,
            google_ads_conversion_label:
              prevSettings?.google_ads_conversion_label ?? null,
            intimate_apparel_policy_confirmed: Boolean(
              prevSettings?.intimate_apparel_policy_confirmed,
            ),
          },
        })
        .catch(() => {})
    }
  })
})
