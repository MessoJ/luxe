import { existsSync } from "node:fs"
import {
  expect,
  test,
  type APIRequestContext,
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
const guestWishlistKey = "luxe.wishlist.v1"
const guestSearchHistoryKey = "luxe.search-history.v1"

type StoreProduct = {
  id: string
  handle: string
  title: string
  metadata?: Record<string, unknown>
  thumbnail?: string
  options: Array<{ id: string; title: string }>
  variants: Array<{
    id: string
    sku: string
    inventory_quantity: number
    manage_inventory: boolean
    allow_backorder: boolean
    options: Array<{ option_id: string; value: string }>
    calculated_price?: { calculated_amount: number }
  }>
}

function storeHeaders() {
  if (!publishableKey) {
    throw new Error("Store API publishable key is not configured.")
  }
  return { "x-publishable-api-key": publishableKey }
}

async function getRegionId(request: APIRequestContext) {
  const response = await request.get(`${backendUrl}/store/regions`, {
    headers: storeHeaders(),
  })
  expect(response.ok()).toBeTruthy()
  const body = await response.json()
  const region = body.regions?.find(
    (candidate: { currency_code: string }) =>
      candidate.currency_code.toLowerCase() === "kes",
  )
  if (!region?.id) {
    throw new Error("The Store API does not expose a KES region.")
  }
  return region.id as string
}

async function listSeededProducts(request: APIRequestContext) {
  const regionId = await getRegionId(request)
  const query = new URLSearchParams({
    limit: "100",
    region_id: regionId,
    fields:
      "+metadata,+variants.calculated_price,+variants.inventory_quantity,+variants.manage_inventory,+variants.allow_backorder,*variants.options,*options",
  })
  const response = await request.get(
    `${backendUrl}/store/products?${query.toString()}`,
    { headers: storeHeaders() },
  )
  expect(response.ok()).toBeTruthy()
  const body = await response.json()
  return body.products as StoreProduct[]
}

function parseDisplayedKesAmount(text: string | null) {
  const amount = Number(text?.replace(/[^\d.]/g, ""))
  if (!Number.isFinite(amount)) {
    throw new Error(`Could not parse a KES amount from "${text}".`)
  }
  return amount
}

async function expectImagesLoaded(page: Page, selector: string) {
  const images = page.locator(selector)
  const count = await images.count()
  for (let index = 0; index < count; index += 1) {
    const image = images.nth(index)
    await expect(image).toBeAttached()
    await image.scrollIntoViewIfNeeded()
    await expect
      .poll(() =>
        image.evaluate((element) => (element as HTMLImageElement).naturalWidth),
      )
      .toBeGreaterThan(0)
  }
}

test.describe("Phase 3 search and catalog", () => {
  test("catalog filters match Meilisearch and survive a hard reload", async ({
    page,
    request,
  }) => {
    const searchUrl = `${storefrontUrl}/ke/store?size=34C&color=Black&sort=price_asc`
    await page.goto(searchUrl)

    await expect(page.getByTestId("catalog-container")).toBeVisible()
    await expect(page.getByTestId("catalog-products")).toBeVisible({
      timeout: 30_000,
    })
    await expect(page).toHaveURL(/size=34C/)
    await expect(page).toHaveURL(/color=Black/)
    await expect(page).toHaveURL(/sort=price_asc/)
    const firstCatalogImage = page
      .getByTestId("catalog-products")
      .locator("img")
      .first()
    await expect(firstCatalogImage).toHaveAttribute("fetchpriority", "high")
    const firstImageSource = await firstCatalogImage.evaluate(
      (image) => (image as HTMLImageElement).currentSrc,
    )
    expect(firstImageSource).toMatch(/\/static\/.*productTile-\d+\.webp$/)
    const preloadedImageSrcSets = await page
      .locator('link[rel="preload"][as="image"]')
      .evaluateAll((links) =>
        links.map((link) => link.getAttribute("imagesrcset") ?? ""),
      )
    expect(
      preloadedImageSrcSets.some((srcSet) => srcSet.includes(firstImageSource)),
    ).toBe(true)

    const expectedResponse = await request.post(`${backendUrl}/store/search`, {
      headers: storeHeaders(),
      data: {
        queries: [
          {
            entity: "product",
            filters: {
              size_values: { $contains: "34C" },
              color_values: { $contains: "Black" },
            },
            pagination: {
              take: 100,
              order: { min_price_kes: "ASC" },
            },
            search_options: {
              facets: ["size_values", "color_values", "category"],
            },
          },
        ],
      },
    })
    expect(expectedResponse.ok()).toBeTruthy()
    const expectedBody = await expectedResponse.json()
    const expectedIds = expectedBody.results[0].hits.map(
      (hit: { id: string }) => hit.id,
    )
    const actualIds = await page
      .locator('[data-testid="catalog-products"] [data-testid="catalog-product"]')
      .evaluateAll((products) =>
        products.map((product) => product.getAttribute("data-product-id")),
      )
    expect(actualIds).toEqual(expectedIds)

    await page.reload()
    await expect(page.getByTestId("catalog-products")).toBeVisible({
      timeout: 30_000,
    })
    const reloadedIds = await page
      .locator('[data-testid="catalog-products"] [data-testid="catalog-product"]')
      .evaluateAll((products) =>
        products.map((product) => product.getAttribute("data-product-id")),
      )
    expect(reloadedIds).toEqual(expectedIds)
  })

  test("guest search shows query history, clears it, and persists it locally", async ({
    page,
    request,
  }) => {
    const products = await listSeededProducts(request)
    const product = products.find((candidate) => candidate.title)
    if (!product) {
      throw new Error("The Store API returned no product for search acceptance.")
    }

    await page.goto(`${storefrontUrl}/ke/search`)
    const input = page.getByRole("searchbox", { name: "Search products" })
    await input.fill(product.title)
    await expect(
      page.locator(`[data-product-id="${product.id}"]`),
    ).toBeVisible({ timeout: 30_000 })
    await expect(
      page.locator('[data-testid="search-results"] img'),
    ).toHaveCount(1)
    await expectImagesLoaded(page, '[data-testid="search-results"] img')
    await input.fill("")

    const historyChip = page.getByRole("button", {
      name: product.title,
      exact: true,
    })
    await expect(historyChip).toBeVisible()
    await page.reload()
    await expect(page.getByRole("heading", { name: "History" })).toBeVisible()
    await expect(
      page.getByRole("button", { name: product.title, exact: true }),
    ).toBeVisible()
    const savedHistory = await page.evaluate((key) => localStorage.getItem(key), guestSearchHistoryKey)
    expect(savedHistory).toContain(product.title)

    const serverHistory = await request.get(
      `${backendUrl}/store/search-history`,
      { headers: storeHeaders() },
    )
    expect(serverHistory.status()).toBe(401)

    await page.getByRole("button", { name: "Clear all" }).click()
    await expect(page.getByText("Your recent searches will appear here.")).toBeVisible()
    await expect
      .poll(() =>
        page.evaluate((key) => localStorage.getItem(key), guestSearchHistoryKey),
      )
      .toBeNull()
  })

  test("catalog prices, discounts, and result count match Store API and Meilisearch", async ({
    page,
    request,
  }) => {
    const products = await listSeededProducts(request)
    const searchResponse = await request.post(`${backendUrl}/store/search`, {
      headers: storeHeaders(),
      data: {
        queries: [
          {
            entity: "product",
            filters: {},
            pagination: { take: 100 },
          },
        ],
      },
    })
    expect(searchResponse.ok()).toBeTruthy()
    const searchBody = await searchResponse.json()
    const hits = searchBody.results[0].hits as Array<
      { id: string; document: Record<string, unknown> }
    >
    expect(hits.length).toBe(products.length)
    expect(new Set(hits.map((hit) => hit.id))).toEqual(
      new Set(products.map((product) => product.id)),
    )

    await page.goto(`${storefrontUrl}/ke/store`)
    const cards = page.locator(
      '[data-testid="catalog-products"] [data-testid="catalog-product"]',
    )
    await expect(cards).toHaveCount(products.length, { timeout: 30_000 })
    await expect(page.getByTestId("catalog-result-count")).toHaveText(
      `${hits.length} pieces`,
    )

    for (const product of products) {
      const card = page.locator(
        `[data-testid="catalog-product"][data-product-id="${product.id}"]`,
      )
      const hit = hits.find((candidate) => candidate.id === product.id)
      if (!hit) {
        throw new Error(`Meilisearch returned no document for ${product.title}.`)
      }
      const apiPrices = product.variants
        .map((variant) => variant.calculated_price?.calculated_amount)
        .filter((amount): amount is number => typeof amount === "number")
      if (!apiPrices.length) {
        throw new Error(`The Store API returned no price for ${product.title}.`)
      }
      const storeApiPrice = Math.min(...apiPrices)
      expect(hit.document.min_price_kes).toBe(storeApiPrice)
      await expect(card.getByTestId("catalog-current-price")).toBeVisible()
      expect(
        parseDisplayedKesAmount(
          await card.getByTestId("catalog-current-price").textContent(),
        ),
      ).toBe(storeApiPrice)

      const compareAt = product.metadata?.compare_at_price_kes
      if (typeof compareAt === "number" && compareAt > storeApiPrice) {
        const percentOff = Math.round(
          ((compareAt - storeApiPrice) / compareAt) * 100,
        )
        expect(hit.document.original_price_kes).toBe(compareAt)
        await expect(card.getByTestId("catalog-discount-badge")).toHaveText(
          `${percentOff}% off`,
        )
        expect(
          parseDisplayedKesAmount(
            await card.getByTestId("catalog-compare-at").textContent(),
          ),
        ).toBe(compareAt)
      } else {
        expect(hit.document.original_price_kes).toBe(storeApiPrice)
        await expect(card.getByTestId("catalog-discount-badge")).toHaveCount(0)
        await expect(card.getByTestId("catalog-compare-at")).toHaveCount(0)
      }
    }
  })

  test("guest wishlist persists on reload and the saved page reflects it", async ({
    page,
    request,
  }) => {
    const products = await listSeededProducts(request)
    const product = products.find((candidate) => candidate.thumbnail)
    if (!product) {
      throw new Error("The Store API returned no image-backed product.")
    }

    await page.goto(`${storefrontUrl}/ke/store`)
    const tile = page.locator(
      `[data-testid="catalog-product"][data-product-id="${product.id}"]`,
    )
    await expect(tile).toBeVisible({ timeout: 30_000 })
    const saveButton = tile.getByRole("button", {
      name: `Save ${product.title} to wishlist`,
    })
    await saveButton.click()
    await expect(
      tile.getByRole("button", {
        name: `Remove ${product.title} from wishlist`,
      }),
    ).toHaveAttribute("aria-pressed", "true")
    await page.reload()
    const savedTile = page.locator(
      `[data-testid="catalog-product"][data-product-id="${product.id}"]`,
    )
    await expect(
      savedTile.getByRole("button", {
        name: `Remove ${product.title} from wishlist`,
      }),
    ).toHaveAttribute("aria-pressed", "true")
    const savedIds = await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key) ?? "[]") as string[],
      guestWishlistKey,
    )
    expect(savedIds).toContain(product.id)

    await page.goto(`${storefrontUrl}/ke/saved`)
    await expect(page.getByRole("heading", { name: "Saved pieces" })).toBeVisible()
    await expect(page.getByRole("link", { name: `View ${product.title}` })).toBeVisible()
  })

  test("quick-add adds a selected variant and refreshes the dock count without shifting", async ({
    page,
    request,
  }) => {
    const products = await listSeededProducts(request)
    const product = products.find((candidate) =>
      candidate.variants.some(
        (variant) =>
          variant.inventory_quantity > 0 &&
          (!variant.manage_inventory || variant.allow_backorder || variant.inventory_quantity > 0),
      ),
    )
    if (!product) {
      throw new Error("No in-stock product variant is available for quick-add.")
    }

    await page.goto(`${storefrontUrl}/ke/store`)
    const tile = page.locator(
      `[data-testid="catalog-product"][data-product-id="${product.id}"]`,
    )
    await expect(tile).toBeVisible({ timeout: 30_000 })
    await expectImagesLoaded(page, '[data-testid="catalog-products"] img')
    const trigger = tile.getByRole("button", {
      name: `Choose a size for ${product.title}`,
    })
    const isMobile = page.viewportSize()?.width === 390
    const cartLink = isMobile
      ? page.locator(
          'nav[aria-label="Primary navigation"] [data-testid="nav-cart-link"]',
        )
      : page.getByTestId("nav-cart-link").filter({ visible: true })
    const dockBefore = isMobile
      ? await cartLink.evaluate((element) => {
          const { x, y, width, height } = element.getBoundingClientRect()
          return { x, y, width, height }
        })
      : null
    await trigger.click()
    const sizeSheet = page.getByRole("dialog", { name: "Choose options" })
    await expect(sizeSheet).toBeVisible()
    const variant = product.variants.find(
      (candidate) =>
        candidate.inventory_quantity > 0 &&
        (!candidate.manage_inventory ||
          candidate.allow_backorder ||
          candidate.inventory_quantity > 0),
    )
    if (!variant) {
      throw new Error("No in-stock quick-add variant is available.")
    }
    const orderedOptions = [...(product.options ?? [])]
    const colorIdx = orderedOptions.findIndex((option) =>
      /^(color|colour)$/i.test(option.title),
    )
    if (colorIdx > 0) {
      const [colorOpt] = orderedOptions.splice(colorIdx, 1)
      orderedOptions.unshift(colorOpt)
    }
    for (const option of orderedOptions) {
      const selected = variant.options.find(
        (candidate) => candidate.option_id === option.id,
      )
      if (!selected?.value) continue
      const radio = sizeSheet
        .getByRole("group", { name: option.title })
        .getByRole("radio", { name: selected.value, exact: true })
      await radio.focus()
      await radio.press("Space")
      await expect(radio).toBeChecked()
    }
    await sizeSheet.getByRole("button", { name: /Add to bag/ }).click()

    if (isMobile) {
      const bag = page.getByRole("dialog", { name: "Your bag" })
      await expect(bag).toBeVisible({ timeout: 30_000 })
      await expect(bag.getByTestId("cart-item")).toContainText(product.title)
      await expect(page.getByTestId("cart-count-badge")).toHaveText("1")
    } else {
      await expect(cartLink).toContainText("Bag (1)")
      await page.goto(`${storefrontUrl}/ke/cart`)
      await expect(
        page.getByRole("row", { name: new RegExp(product.title) }),
      ).toBeVisible()
    }
    if (isMobile) {
      const dockAfter = await cartLink.evaluate((element) => {
        const { x, y, width, height } = element.getBoundingClientRect()
        return { x, y, width, height }
      })
      expect(dockBefore).not.toBeNull()
      expect(dockAfter).toEqual(dockBefore)
    }
  })

  test("out-of-stock bra and panty sizes are visible but unavailable", async ({
    page,
    request,
  }) => {
    const products = await listSeededProducts(request)
    const cases = [
      {
        sku: "BRA-CLD-BLK-32B",
        steps: [
          { group: "Color", value: "Black" },
          { group: "Band", value: "32" },
        ],
        unavailableGroup: "Cup",
        unavailableName: "B, unavailable",
      },
      {
        sku: "PNT-SEAM-COC-XS",
        steps: [{ group: "Color", value: "Cocoa" }],
        unavailableGroup: "Size",
        unavailableName: "XS, unavailable",
      },
    ]

    await page.goto(`${storefrontUrl}/ke/store`)
    for (const testCase of cases) {
      const product = products.find((candidate) =>
        candidate.variants.some((variant) => variant.sku === testCase.sku),
      )
      if (!product) {
        throw new Error(`The Store API has no variant "${testCase.sku}".`)
      }
      const card = page.locator(
        `[data-testid="catalog-product"][data-product-id="${product.id}"]`,
      )
      await expect(card).toBeVisible({ timeout: 30_000 })
      await card
        .getByRole("button", { name: `Choose a size for ${product.title}` })
        .click()
      const sizeSheet = page.getByRole("dialog", { name: "Choose options" })
      await expect(sizeSheet).toBeVisible()
      for (const step of testCase.steps) {
        const radio = sizeSheet
          .getByRole("group", { name: step.group })
          .getByRole("radio", { name: step.value, exact: true })
        await radio.focus()
        await radio.press("Space")
        await expect(radio).toBeChecked()
      }
      const unavailable = sizeSheet
        .getByRole("group", { name: testCase.unavailableGroup })
        .getByRole("radio", { name: testCase.unavailableName })
      await expect(unavailable).toBeVisible()
      await expect(unavailable).toBeDisabled()
      await page.keyboard.press("Escape")
    }
  })

  test("filter controls and quick-add sheet support keyboard focus and restoration", async ({
    page,
    request,
  }) => {
    const products = await listSeededProducts(request)
    const searchProduct = products.find((candidate) => candidate.thumbnail)
    if (!searchProduct) {
      throw new Error("The Store API returned no product for keyboard search.")
    }

    await page.goto(`${storefrontUrl}/ke/search`)
    const searchInput = page.getByRole("searchbox", { name: "Search products" })
    await searchInput.focus()
    await expect(searchInput).toBeFocused()
    await page.keyboard.type(searchProduct.title, { delay: 50 })
    await expect(
      page.getByRole("link", { name: `View ${searchProduct.title}` }),
    ).toBeVisible({ timeout: 30_000 })
    await page.keyboard.press("Escape")
    await expect(searchInput).toHaveValue("")

    await page.goto(`${storefrontUrl}/ke/store`)
    await expect(page.getByTestId("catalog-results")).toBeVisible({
      timeout: 30_000,
    })
    const filterStrip = page.getByTestId("catalog-filter-strip")
    await expect(filterStrip).toHaveCSS("overflow-x", "auto")
    await expect(filterStrip).toHaveCSS("overflow-y", "hidden")
    await expect(filterStrip).toHaveCSS("scrollbar-width", "none")

    const categoryFilter = page.getByRole("button", { name: "Category" })
    await categoryFilter.focus()
    await page.keyboard.press("Enter")
    const categoryOptions = page.getByTestId("catalog-filter-category-options")
    await expect(categoryOptions).toBeVisible()
    await expect(
      categoryOptions.getByRole("button", { name: /Body Tape & Essentials/ }),
    ).toBeVisible()
    const categoryPanelBounds = await categoryOptions.evaluate((panel) => {
      const { bottom, left, right, top } = panel.getBoundingClientRect()
      return { bottom, left, right, top, height: window.innerHeight, width: window.innerWidth }
    })
    expect(categoryPanelBounds.left).toBeGreaterThanOrEqual(0)
    expect(categoryPanelBounds.right).toBeLessThanOrEqual(categoryPanelBounds.width)
    expect(categoryPanelBounds.top).toBeGreaterThanOrEqual(0)
    expect(categoryPanelBounds.bottom).toBeLessThanOrEqual(categoryPanelBounds.height)
    await page.keyboard.press("Escape")
    await expect(categoryOptions).toBeHidden()
    await expect(categoryFilter).toBeFocused()

    const sizeFilter = page.getByRole("button", { name: "Size" })
    await expect(sizeFilter).toBeVisible()
    await sizeFilter.focus()
    await page.keyboard.press("Enter")
    const sizeOptions = page.getByTestId("catalog-filter-size-options")
    const sizeButton = sizeOptions.getByRole("button").first()
    await expect(sizeButton).toBeVisible()
    await sizeButton.focus()
    await expect(sizeButton).toBeFocused()

    const product = page.locator('[data-testid="catalog-product"]').first()
    const trigger = product.getByRole("button", { name: /^Choose a size for / })
    await trigger.focus()
    await page.keyboard.press("Enter")
    const sizeSheet = page.getByRole("dialog", { name: "Choose options" })
    await expect(sizeSheet).toBeVisible()
    await expect(sizeSheet.locator("button").first()).toBeFocused()
    await page.keyboard.press("Escape")
    await expect(sizeSheet).toHaveCount(0)
    await expect(trigger).toBeFocused()
  })
})
