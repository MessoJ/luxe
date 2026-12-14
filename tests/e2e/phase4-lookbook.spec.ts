import { existsSync } from "node:fs"
import AxeBuilder from "@axe-core/playwright"
import {
  expect,
  test,
  type APIRequestContext,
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
const storefrontUrl =
  process.env.E2E_STOREFRONT_URL ?? "http://localhost:8000"
const publishableKey =
  process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY ??
  process.env.MEDUSA_PUBLISHABLE_KEY

type LookItem = {
  id: string
  product_id: string
  label: string
  position: number
}

type StoreLook = {
  id: string
  look_number: string
  title: string
  hero_image_url: string | null
  hotspots: { points: { look_item_id: string }[] }
  items: LookItem[]
}

type Product = {
  id: string
  title: string
  options: { id: string; title: string }[]
  variants: {
    id: string
    inventory_quantity: number
    manage_inventory: boolean
    allow_backorder: boolean
    options: { option_id: string; value: string }[]
  }[]
}

function storeHeaders() {
  if (!publishableKey) {
    throw new Error("Store API publishable key is not configured.")
  }

  return { "x-publishable-api-key": publishableKey }
}

function numberLabel(lookNumber: string) {
  return lookNumber.replace(/^look\s*/i, "")
}

function orderedOptionsForPiece(product: Product) {
  const rank = (title: string) => {
    if (/^(color|colour)$/i.test(title)) return 0
    if (/^band$/i.test(title)) return 1
    if (/^cup$/i.test(title)) return 2
    if (/^size$/i.test(title)) return 3
    return 4
  }
  return [...product.options].sort(
    (left, right) => rank(left.title) - rank(right.title),
  )
}

async function getLooks(request: APIRequestContext) {
  const response = await request.get(`${backendUrl}/store/looks`, {
    headers: storeHeaders(),
  })
  expect(response.ok()).toBeTruthy()
  const body = (await response.json()) as { looks: StoreLook[] }
  expect(body.looks.length).toBeGreaterThan(0)
  return body.looks
}

async function getProduct(
  request: APIRequestContext,
  productId: string,
) {
  const fields = new URLSearchParams({
    fields:
      "+variants.inventory_quantity,+variants.manage_inventory,+variants.allow_backorder,*variants.options,*options",
  })
  const response = await request.get(
    `${backendUrl}/store/products/${productId}?${fields}`,
    { headers: storeHeaders() },
  )
  expect(response.ok()).toBeTruthy()
  return (await response.json()).product as Product
}

test.describe("Phase 4 lookbook stage", () => {
  test.beforeEach(() => {
    test.setTimeout(90_000)
  })

  test("renders the live look count and navigates the stage by keyboard", async ({
    page,
    request,
  }) => {
    const looks = await getLooks(request)
    await page.goto(`${storefrontUrl}/ke`, { waitUntil: "networkidle" })

    await expect(page.getByTestId("look-slide")).toHaveCount(looks.length)
    await expect(page.getByTestId("look-number")).toHaveCount(looks.length)

    for (const look of looks) {
      await expect(
        page.getByRole("button", {
          name: `Show look ${numberLabel(look.look_number)}`,
        }),
      ).toBeVisible()
    }

    const settingsResponse = await request.get(
      `${backendUrl}/store/storefront-settings`,
      { headers: storeHeaders() },
    )
    expect(settingsResponse.ok()).toBeTruthy()
    const settings = await settingsResponse.json()
    const categoryGroup = page.getByRole("group", {
      name: "Filter looks by category",
    })
    if (looks.length < settings.category_pill_visibility_threshold) {
      await expect(categoryGroup).toHaveCount(0)
    }

    if (looks.length > 1) {
      const currentRailItem = page.locator(
        '[data-testid="look-number"][aria-current="true"]',
      )
      const initialNumber = await currentRailItem.textContent()
      const stage = page.getByRole("region", { name: "Lookbook stage" })
      await stage.focus()
      await page.keyboard.press("ArrowRight")
      await expect
        .poll(() => currentRailItem.textContent())
        .not.toBe(initialNumber)
    }
  })

  test("a composed-piece hotspot opens that piece in the look drawer", async ({
    page,
    request,
  }) => {
    const looks = await getLooks(request)
    const look = looks.find(
      (candidate) =>
        !candidate.hero_image_url ||
        candidate.hotspots.points.length > 0,
    )
    if (!look?.items.length) {
      throw new Error("The Store API has no look with a shopable piece hotspot.")
    }

    const pieceId = look.hero_image_url
      ? look.hotspots.points[0]?.look_item_id
      : look.items[0].id
    const piece = look.items.find((item) => item.id === pieceId)
    if (!piece) {
      throw new Error("The chosen look hotspot does not reference a look piece.")
    }

    await page.goto(`${storefrontUrl}/ke`, { waitUntil: "networkidle" })
    await page
      .getByRole("button", {
        name: `Show look ${numberLabel(look.look_number)}`,
      })
      .click()
    await page.getByTestId("shop-the-look").click()

    const panel = page.getByTestId("look-pieces-panel")
    await expect(panel).toBeVisible()
    await expect(
      panel.locator(`[data-look-item-id="${look.items[0].id}"]`),
    ).toHaveAttribute("data-selected-piece", "true")
  })

  test("Cloud bra availability follows the selected colour and band", async ({
    page,
    request,
  }) => {
    const looks = await getLooks(request)
    const look = looks.find((candidate) =>
      candidate.items.some((item) => item.label === "Bra"),
    )
    const braItem = look?.items.find((item) => item.label === "Bra")
    if (!look || !braItem) {
      throw new Error("The Store API has no approved look containing a bra.")
    }

    const bra = await getProduct(request, braItem.product_id)
    const colorOption = bra.options.find((option) =>
      /^(color|colour)$/i.test(option.title),
    )
    const bandOption = bra.options.find((option) => /^band$/i.test(option.title))
    const cupOption = bra.options.find((option) => /^cup$/i.test(option.title))
    if (!colorOption || !bandOption || !cupOption) {
      throw new Error("The approved bra product does not expose a Band × Cup matrix.")
    }

    const optionValue = (
      variant: Product["variants"][number],
      optionId: string,
    ) => variant.options.find((option) => option.option_id === optionId)?.value
    const inStock = (variant: Product["variants"][number]) =>
      !variant.manage_inventory ||
      variant.allow_backorder ||
      variant.inventory_quantity > 0
    const black32B = bra.variants.find(
      (variant) =>
        optionValue(variant, colorOption.id) === "Black" &&
        optionValue(variant, bandOption.id) === "32" &&
        optionValue(variant, cupOption.id) === "B",
    )
    const black32C = bra.variants.find(
      (variant) =>
        optionValue(variant, colorOption.id) === "Black" &&
        optionValue(variant, bandOption.id) === "32" &&
        optionValue(variant, cupOption.id) === "C",
    )
    expect(black32B).toBeDefined()
    expect(black32C).toBeDefined()
    expect(inStock(black32B!)).toBe(false)
    expect(inStock(black32C!)).toBe(true)

    await page.goto(`${storefrontUrl}/ke`, { waitUntil: "networkidle" })
    await page
      .getByRole("button", {
        name: `Show look ${numberLabel(look.look_number)}`,
      })
      .click()
    await page.getByTestId("shop-the-look").click()

    const heroImg = page
      .locator(`[data-look-id="${look.id}"] img`)
      .first()
    const initialHeroSrc = await heroImg.getAttribute("src")

    const braPicker = page
      .getByTestId("look-pieces-panel")
      .locator(`[data-look-item-id="${braItem.id}"]`)
    const colorGroup = braPicker.getByRole("group", {
      name: colorOption.title,
    })
    const bandGroup = braPicker.getByRole("group", {
      name: bandOption.title,
    })
    const cupGroup = braPicker.getByRole("group", { name: cupOption.title })
    await expect(colorGroup).toBeEnabled()
    const black = colorGroup.getByRole("radio", {
      name: "Black",
      exact: true,
    })
    await expect(black).toBeChecked()
    const band32 = bandGroup.getByRole("radio", { name: "32", exact: true })
    await expect(band32).toBeEnabled()
    const caramel = colorGroup.getByRole("radio", {
      name: "Caramel",
      exact: true,
    })
    await caramel.focus()
    await caramel.press("Space")
    await expect(caramel).toBeChecked()
    await expect
      .poll(() => heroImg.getAttribute("src"))
      .not.toBe(initialHeroSrc)
    await black.focus()
    await black.press("Space")
    await expect(black).toBeChecked()
    await band32.focus()
    await band32.press("Space")
    await expect(band32).toBeChecked()
    await expect(cupGroup).toBeVisible()
    await expect(
      cupGroup.getByRole("radio", { name: "B, unavailable" }),
    ).toBeDisabled()
    await expect(
      cupGroup.getByRole("radio", { name: "C", exact: true }),
    ).toBeEnabled()
  })

  test("adds the live look at its bundle price and keeps it after reload", async ({
    page,
    request,
  }) => {
    const looks = await getLooks(request)
    const look = looks.find((candidate) => candidate.items.length >= 2)
    if (!look) {
      throw new Error("The Store API has no look with at least two pieces.")
    }

    const products = await Promise.all(
      look.items.map((item) => getProduct(request, item.product_id)),
    )
    const selected = products.map((product) => {
      const variant = product.variants.find(
        (candidate) =>
          !candidate.manage_inventory ||
          candidate.allow_backorder ||
          candidate.inventory_quantity > 0,
      )
      if (!variant) {
        throw new Error(`Product "${product.id}" has no available variant.`)
      }
      return { product, variant }
    })

    await page.goto(`${storefrontUrl}/ke`, { waitUntil: "networkidle" })
    await page
      .getByRole("button", {
        name: `Show look ${numberLabel(look.look_number)}`,
      })
      .click()
    await page.getByTestId("shop-the-look").click()

    const panel = page.getByTestId("look-pieces-panel")
    for (const [index, item] of look.items.entries()) {
      const piecePicker = panel.locator(`[data-look-item-id="${item.id}"]`)
      const { product, variant } = selected[index]
      const orderedOptions = orderedOptionsForPiece(product)
      for (const [optionIndex, option] of orderedOptions.entries()) {
        const value = variant.options.find(
          (candidate) => candidate.option_id === option.id,
        )?.value
        if (!value) {
          throw new Error(
            `Variant "${variant.id}" is missing option "${option.title}".`,
          )
        }
        const radio = piecePicker
          .getByRole("group", { name: option.title })
          .getByRole("radio", { name: value, exact: true })
        if (!(await radio.isChecked())) {
          await radio.focus()
          await radio.press("Space")
        }
        if (optionIndex < orderedOptions.length - 1) {
          await expect(radio).toBeChecked()
        }
      }
      await expect(
        piecePicker.getByRole("button", { name: `Edit ${item.label}` }),
      ).toBeVisible()
    }

    await panel.getByRole("button", { name: /Add full look to bag/ }).click()
    const cartSheet = page.getByTestId("cart-sheet")
    await expect(cartSheet).toBeVisible({ timeout: 15_000 })
    await expect(
      cartSheet.getByTestId("shipping-calculated-note"),
    ).toBeVisible()

    const cartId = (await page.context().cookies(storefrontUrl)).find(
      (cookie) => cookie.name === "_medusa_cart_id",
    )?.value
    if (!cartId) {
      throw new Error("Adding the look did not persist a cart cookie.")
    }

    const cartUrl = `${backendUrl}/store/carts/${encodeURIComponent(cartId)}?fields=${encodeURIComponent(
      "+currency_code,+item_total,*items,*shipping_methods",
    )}`
    const cartResponse = await request.get(cartUrl, {
      headers: storeHeaders(),
    })
    expect(cartResponse.ok()).toBeTruthy()
    const body = (await cartResponse.json()) as {
      cart: {
        id: string
        currency_code: string
        item_total: number
        items: {
          variant_id: string
          unit_price: number
          quantity: number
          metadata: Record<string, unknown> | null
        }[]
        shipping_methods: { name: string; amount: number }[]
      }
    }
    const bundleItems = body.cart.items.filter(
      (item) => item.metadata?.luxe_look_id === look.id,
    )
    expect(body.cart.currency_code).toBe("kes")
    expect(bundleItems).toHaveLength(look.items.length)
    expect(
      new Set(bundleItems.map((item) => item.variant_id)),
    ).toEqual(new Set(selected.map(({ variant }) => variant.id)))
    expect(
      bundleItems.reduce(
        (total, item) => total + item.unit_price * item.quantity,
        0,
      ),
    ).toBe(look.bundle_price_kes)

    const settingsResponse = await request.get(
      `${backendUrl}/store/storefront-settings`,
      { headers: storeHeaders() },
    )
    expect(settingsResponse.ok()).toBeTruthy()
    const settings = (await settingsResponse.json()) as {
      free_delivery_threshold: { amount: number }
      delivery_progress_wording: {
        below_threshold: string
        reached_threshold: string
      }
    }
    expect(settings.free_delivery_threshold.amount).toBeGreaterThan(0)
    const subtotal = bundleItems.reduce(
      (total, item) => total + item.unit_price * item.quantity,
      0,
    )
    expect(body.cart.item_total).toBe(subtotal)
    const progress = Math.min(
      100,
      (subtotal / settings.free_delivery_threshold.amount) * 100,
    )
    await expect(cartSheet.getByTestId("free-delivery-progress")).toHaveAttribute(
      "aria-valuenow",
      String(Math.round(progress)),
    )
    const wording =
      subtotal < settings.free_delivery_threshold.amount
        ? settings.delivery_progress_wording.below_threshold
        : settings.delivery_progress_wording.reached_threshold
    await expect(cartSheet).toContainText(wording.split("{amount}")[0].trim())

    await page.reload({ waitUntil: "networkidle" })
    const persistedCartId = (await page.context().cookies(storefrontUrl)).find(
      (cookie) => cookie.name === "_medusa_cart_id",
    )?.value
    expect(persistedCartId).toBe(cartId)
    const persistedResponse = await request.get(cartUrl, {
      headers: storeHeaders(),
    })
    expect(persistedResponse.ok()).toBeTruthy()
    const persistedBody = (await persistedResponse.json()) as {
      cart: {
        items: {
          variant_id: string
          unit_price: number
          quantity: number
          metadata: Record<string, unknown> | null
        }[]
      }
    }
    const persistedBundleItems = persistedBody.cart.items.filter(
      (item) => item.metadata?.luxe_look_id === look.id,
    )
    expect(persistedBundleItems).toHaveLength(look.items.length)
    expect(
      persistedBundleItems.reduce(
        (total, item) => total + item.unit_price * item.quantity,
        0,
      ),
    ).toBe(look.bundle_price_kes)
  })

  test("lookbook and open drawer have no serious or critical Axe violations", async ({
    page,
    request,
  }) => {
    const looks = await getLooks(request)
    const look = looks.find((candidate) => candidate.items.length > 0)
    if (!look) {
      throw new Error("The Store API has no look pieces to test.")
    }

    await page.goto(`${storefrontUrl}/ke`, { waitUntil: "networkidle" })
    const scan = async () => {
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze()
      return results.violations
        .filter((violation) =>
          ["serious", "critical"].includes(violation.impact ?? ""),
        )
        .map((violation) => ({
          id: violation.id,
          impact: violation.impact,
          targets: violation.nodes.map((node) => node.target),
        }))
    }

    expect(await scan()).toEqual([])
    const item = look.hero_image_url
      ? look.items.find(
          (candidate) =>
            candidate.id === look.hotspots.points[0]?.look_item_id,
        )
      : look.items[0]
    if (!item) {
      throw new Error("The look has no piece to open in the drawer.")
    }
    await page.getByTestId("shop-the-look").click()
    await expect(page.getByTestId("look-pieces-panel")).toBeVisible()
    expect(await scan()).toEqual([])
  })

  test("reduced motion disables lookbook auto-advance controls", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await page.goto(`${storefrontUrl}/ke`, { waitUntil: "networkidle" })
    await expect(
      page.getByRole("button", { name: /Play lookbook|Pause lookbook/ }),
    ).toHaveCount(0)
    await expect(page.getByTestId("look-slide").first()).toHaveCSS(
      "filter",
      "none",
    )
  })
})
