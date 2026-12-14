import { randomUUID } from "node:crypto"
import { existsSync } from "node:fs"
import { expect, test, type APIRequestContext, type Page } from "@playwright/test"

for (const path of [".env", "apps/backend/.env", "apps/storefront/.env.local"]) {
  if (existsSync(path)) process.loadEnvFile(path)
}

const backendUrl =
  process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ?? "http://127.0.0.1:9000"
const storefrontUrl = process.env.E2E_STOREFRONT_URL ?? "http://localhost:8000"
const publishableKey =
  process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY ??
  process.env.MEDUSA_PUBLISHABLE_KEY

function storeHeaders() {
  if (!publishableKey) throw new Error("Store API publishable key is not configured.")
  return { "x-publishable-api-key": publishableKey }
}

async function expectOk(response: { ok(): boolean; text(): Promise<string> }) {
  const body = await response.text()
  expect(response.ok(), body).toBeTruthy()
  return JSON.parse(body) as Record<string, unknown>
}

async function createCustomerToken(request: APIRequestContext) {
  const email = `phase5-account-${randomUUID()}@example.test`
  const password = `Phase5-${randomUUID()}!`
  const registration = await expectOk(
    await request.post(`${backendUrl}/auth/customer/emailpass/register`, {
      headers: storeHeaders(),
      data: { email, password },
    }),
  )
  const registrationToken = registration.token
  if (typeof registrationToken !== "string") {
    throw new Error("Customer registration did not return a token.")
  }

  await expectOk(
    await request.post(`${backendUrl}/store/customers`, {
      headers: {
        ...storeHeaders(),
        authorization: `Bearer ${registrationToken}`,
      },
      data: { email, first_name: "Phase Five", last_name: "Account" },
    }),
  )

  const login = await expectOk(
    await request.post(`${backendUrl}/auth/customer/emailpass`, {
      headers: storeHeaders(),
      data: { email, password },
    }),
  )
  if (typeof login.token !== "string") {
    throw new Error("Customer login did not return an authentication token.")
  }
  return { email, token: login.token }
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

test("customer can request data deletion and see its pending status", async ({
  page,
  request,
}) => {
  const customer = await createCustomerToken(request)
  await setCustomerCookie(page, customer.token)

  await page.goto(`${storefrontUrl}/ke/account/profile`)
  await expect(page.getByTestId("profile-page-wrapper")).toBeVisible()
  const requestButton = page.getByRole("button", {
    name: "Request account data deletion",
  })
  await requestButton.evaluate((element) =>
    element.scrollIntoView({ block: "center" }),
  )
  await requestButton.click()
  await expect(
    page.getByText("Your request has been sent for review.", { exact: true }),
  ).toBeVisible()

  const savedRequest = await expectOk(
    await request.get(`${backendUrl}/store/customers/me/data-deletion-requests`, {
      headers: {
        ...storeHeaders(),
        authorization: `Bearer ${customer.token}`,
      },
    }),
  )
  expect(savedRequest.request).toMatchObject({ status: "pending" })

  await page.reload()
  await expect(
    page.getByText("Your request is pending.", { exact: true }),
  ).toBeVisible()
})

test("customer can save a shipping address to their account", async ({
  page,
  request,
}) => {
  const customer = await createCustomerToken(request)
  await setCustomerCookie(page, customer.token)

  await page.goto(`${storefrontUrl}/ke/account/addresses`)
  await expect(page.getByTestId("addresses-page-wrapper")).toBeVisible()
  await page.waitForLoadState("networkidle")
  await page.reload()
  await expect(page.getByTestId("add-address-button")).toBeVisible()
  await page.getByTestId("add-address-button").click()
  await expect(page.getByTestId("add-address-modal")).toBeVisible({
    timeout: 10_000,
  })
  await page.getByTestId("first-name-input").fill("Phase Five")
  await page.getByTestId("last-name-input").fill("Account")
  await page.getByTestId("address-1-input").fill("1 Test Lane")
  await page.getByTestId("postal-code-input").fill("00100")
  await page.getByTestId("city-input").fill("Nairobi")
  await page.getByTestId("country-select").selectOption("ke")
  await page.getByTestId("save-button").click()

  const address = page.getByTestId("address-container")
  await expect(address).toBeVisible()
  await expect(address.getByTestId("address-address")).toHaveText(
    "1 Test Lane",
  )
  await expect(address.getByTestId("address-postal-city")).toHaveText(
    "00100, Nairobi",
  )

  const customerResponse = await expectOk(
    await request.get(`${backendUrl}/store/customers/me?fields=*addresses`, {
      headers: {
        ...storeHeaders(),
        authorization: `Bearer ${customer.token}`,
      },
    }),
  )
  expect(customerResponse.customer).toMatchObject({
    addresses: [
      expect.objectContaining({
        address_1: "1 Test Lane",
        city: "Nairobi",
        postal_code: "00100",
        country_code: "ke",
      }),
    ],
  })
})
