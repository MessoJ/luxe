import { randomUUID } from "node:crypto"
import { existsSync } from "node:fs"
import {
  expect,
  test as base,
  type APIRequestContext,
  type Browser,
  type Page,
} from "@playwright/test"

for (const path of [
  ".env",
  "apps/backend/.env",
  "apps/storefront/.env.local",
]) {
  if (existsSync(path)) {
    process.loadEnvFile(path)
  }
}

const backendUrl =
  process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ?? "http://127.0.0.1:9000"
const storefrontUrl = process.env.E2E_STOREFRONT_URL ?? "http://localhost:8000"
const publishableKey =
  process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY ??
  process.env.MEDUSA_PUBLISHABLE_KEY

type TestProduct = {
  id: string
  handle: string
  title: string
  thumbnail?: string
}

type CustomerSession = {
  email: string
  token: string
}

function storeHeaders() {
  if (!publishableKey) {
    throw new Error("Store API publishable key is not configured.")
  }
  return { "x-publishable-api-key": publishableKey }
}

async function responseBody(response: Awaited<ReturnType<APIRequestContext["post"]>>) {
  const body = await response.text()
  expect(response.ok(), body).toBeTruthy()
  return JSON.parse(body) as Record<string, unknown>
}

async function createCustomerSession(
  request: APIRequestContext,
): Promise<CustomerSession> {
  const email = `phase3-e2e-${randomUUID()}@example.test`
  const password = `Phase3-${randomUUID()}!`
  const registration = await request.post(
    `${backendUrl}/auth/customer/emailpass/register`,
    {
      headers: storeHeaders(),
      data: { email, password },
    },
  )
  const registrationBody = await responseBody(registration)
  const registrationToken = registrationBody.token
  if (typeof registrationToken !== "string") {
    throw new Error("Customer registration did not return a registration token.")
  }

  const customerResponse = await request.post(`${backendUrl}/store/customers`, {
    headers: {
      ...storeHeaders(),
      authorization: `Bearer ${registrationToken}`,
    },
    data: {
      email,
      first_name: "Phase Three",
      last_name: "Fixture",
    },
  })
  await responseBody(customerResponse)

  const login = await request.post(
    `${backendUrl}/auth/customer/emailpass`,
    {
      headers: storeHeaders(),
      data: { email, password },
    },
  )
  const loginBody = await responseBody(login)
  const token = loginBody.token
  if (typeof token !== "string") {
    throw new Error("Customer login did not return an authentication token.")
  }

  const customer = await request.get(`${backendUrl}/store/customers/me`, {
    headers: {
      ...storeHeaders(),
      authorization: `Bearer ${token}`,
    },
  })
  await responseBody(customer)

  return { email, token }
}

async function setCustomerCookie(page: Page, token: string) {
  const storefront = new URL(storefrontUrl)
  await page.context().addCookies([
    {
      name: "_medusa_jwt",
      value: token,
      domain: storefront.hostname,
      path: "/",
      httpOnly: true,
      secure: storefront.protocol === "https:",
      sameSite: "Lax",
    },
  ])
}

const test = base.extend<{ authenticatedCustomer: CustomerSession }>({
  authenticatedCustomer: async ({ page, request }, use) => {
    const customer = await createCustomerSession(request)
    await setCustomerCookie(page, customer.token)
    await use(customer)
  },
})

async function getSeededProducts(
  request: APIRequestContext,
): Promise<TestProduct[]> {
  const regionsResponse = await request.get(`${backendUrl}/store/regions`, {
    headers: storeHeaders(),
  })
  const regionsBody = await responseBody(regionsResponse)
  const regions = regionsBody.regions as Array<{
    id: string
    currency_code: string
  }>
  const region = regions.find(
    (candidate) => candidate.currency_code.toLowerCase() === "kes",
  )
  if (!region) {
    throw new Error("The Store API does not expose a KES region.")
  }

  const productsResponse = await request.get(
    `${backendUrl}/store/products?limit=100&region_id=${encodeURIComponent(region.id)}`,
    { headers: storeHeaders() },
  )
  const productsBody = await responseBody(productsResponse)
  return productsBody.products as TestProduct[]
}

test("signed-in wishlist and search history persist through the customer Store API", async ({
  authenticatedCustomer,
  browser,
  page,
  request,
}, testInfo) => {
  const products = await getSeededProducts(request)
  const [firstProduct, secondProduct] = products.filter(
    (product) => product.title && product.handle,
  )
  const wishlistProduct = products.find((product) => product.thumbnail)
  if (!firstProduct || !secondProduct || !wishlistProduct) {
    throw new Error("The Store API returned too few products for customer tests.")
  }

  await page.goto(`${storefrontUrl}/ke/account/profile`)
  await expect(page.getByTestId("profile-page-wrapper")).toBeVisible()
  await page.goto(`${storefrontUrl}/ke/search`)
  const searchInput = page.getByRole("searchbox", { name: "Search products" })
  await searchInput.fill(firstProduct.title)
  await expect(
    page.locator(`[data-product-id="${firstProduct.id}"]`),
  ).toBeVisible({ timeout: 30_000 })
  const firstHistoryEntry = page.getByRole("button", {
    name: `Remove ${firstProduct.title} from search history`,
  })
  const customerHeaders = {
    ...storeHeaders(),
    authorization: `Bearer ${authenticatedCustomer.token}`,
  }
  await expect
    .poll(
      async () => {
        const response = await request.get(
          `${backendUrl}/store/search-history`,
          { headers: customerHeaders },
        )
        const body = await response.json()
        return {
          recorded: body.entries?.some(
            (entry: { query: string }) => entry.query === firstProduct.title,
          ),
          alert: (await page.getByRole("alert").allTextContents()).join(" | "),
        }
      },
      { timeout: 15_000 },
    )
    .toMatchObject({ recorded: true })
  await searchInput.fill("")
  await expect(firstHistoryEntry).toBeVisible({ timeout: 30_000 })

  const firstHistoryResponse = await request.get(
    `${backendUrl}/store/search-history`,
    { headers: customerHeaders },
  )
  const firstHistoryBody = await responseBody(firstHistoryResponse)
  expect(firstHistoryBody.entries).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ query: firstProduct.title }),
    ]),
  )
  await expect
    .poll(() =>
      page.evaluate(() => localStorage.getItem("luxe.search-history.v1")),
    )
    .toBeNull()

  await firstHistoryEntry.click()
  await expect(firstHistoryEntry).toHaveCount(0)
  const afterDeleteResponse = await request.get(
    `${backendUrl}/store/search-history`,
    { headers: customerHeaders },
  )
  const afterDeleteBody = await responseBody(afterDeleteResponse)
  expect(afterDeleteBody.entries).not.toEqual(
    expect.arrayContaining([
      expect.objectContaining({ query: firstProduct.title }),
    ]),
  )

  await searchInput.fill(secondProduct.title)
  await expect(
    page.locator(`[data-product-id="${secondProduct.id}"]`),
  ).toBeVisible({ timeout: 30_000 })
  await expect
    .poll(async () => {
      const response = await request.get(
        `${backendUrl}/store/search-history`,
        { headers: customerHeaders },
      )
      const body = await response.json()
      return body.entries?.some(
        (entry: { query: string }) => entry.query === secondProduct.title,
      )
    })
    .toBe(true)
  await searchInput.fill("")
  const clearHistory = page.getByRole("button", { name: "Clear all" })
  await expect(clearHistory).toBeVisible({ timeout: 30_000 })
  await expect(
    page.getByRole("button", {
      name: `Remove ${secondProduct.title} from search history`,
    }),
  ).toBeVisible()
  await clearHistory.click()
  await expect(
    page.getByText("Your recent searches will appear here."),
  ).toBeVisible()
  const clearedHistoryResponse = await request.get(
    `${backendUrl}/store/search-history`,
    { headers: customerHeaders },
  )
  const clearedHistoryBody = await responseBody(clearedHistoryResponse)
  expect(clearedHistoryBody.entries).toEqual([])

  await page.goto(`${storefrontUrl}/ke/store`)
  const productTile = page.locator(
    `[data-testid="catalog-product"][data-product-id="${wishlistProduct.id}"]`,
  )
  await expect(productTile).toBeVisible({ timeout: 30_000 })
  await productTile
    .getByRole("button", {
      name: `Save ${wishlistProduct.title} to wishlist`,
    })
    .click()
  await expect(
    productTile.getByRole("button", {
      name: `Remove ${wishlistProduct.title} from wishlist`,
    }),
  ).toHaveAttribute("aria-pressed", "true")

  const wishlistResponse = await request.get(`${backendUrl}/store/wishlist`, {
    headers: customerHeaders,
  })
  const wishlistBody = await responseBody(wishlistResponse)
  expect(wishlistBody.items).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ product_id: wishlistProduct.id }),
    ]),
  )

  const viewport = page.viewportSize()
  if (!viewport) {
    throw new Error("Playwright did not configure a viewport for this project.")
  }
  const nextContext = await browser.newContext({
    viewport,
    isMobile: testInfo.project.name === "mobile",
    hasTouch: testInfo.project.name === "mobile",
  })
  try {
    await nextContext.addCookies(await page.context().cookies(storefrontUrl))
    const nextPage = await nextContext.newPage()
    await nextPage.goto(`${storefrontUrl}/ke/saved`)
    await expect(
      nextPage.getByRole("link", {
        name: `View ${wishlistProduct.title}`,
      }),
    ).toBeVisible({ timeout: 30_000 })
    await expect
      .poll(() =>
        nextPage.evaluate(() => localStorage.getItem("luxe.wishlist.v1")),
      )
      .toBeNull()
  } finally {
    await nextContext.close()
  }
})
