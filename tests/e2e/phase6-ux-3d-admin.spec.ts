import { randomUUID } from "node:crypto"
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
const ownerEmail = process.env.LOCAL_OWNER_EMAIL
const ownerPassword = process.env.LOCAL_OWNER_PASSWORD

async function signInAdminApi(request: APIRequestContext, email: string, password: string) {
  const res = await request.post(`${backendUrl}/auth/user/emailpass`, {
    data: { email, password },
  })
  expect(res.ok(), await res.text()).toBeTruthy()
  const { token } = (await res.json()) as { token?: string }
  if (!token) throw new Error("Admin API login failed.")
  return token
}

test.describe("Admin UX Overhaul, Role Landing, Collapsible Legacy Tools & 3D Garment Studio", () => {
  test.beforeEach(() => {
    test.setTimeout(120_000)
  })

  test("Owner lands on Store overview, collapsed classic tools work, and 3D Garment Studio persists config", async ({
    page,
    request,
  }) => {
    if (!ownerEmail || !ownerPassword) {
      throw new Error("Local owner credentials are required.")
    }
    const token = await signInAdminApi(request, ownerEmail, ownerPassword)
    const catalogRes = await request.get(`${backendUrl}/admin/catalog-3d`, {
      headers: { authorization: `Bearer ${token}` },
    })
    expect(catalogRes.ok()).toBeTruthy()
    const { products } = (await catalogRes.json()) as {
      products: {
        id: string
        title: string
        handle: string
        garment_3d: Record<string, unknown>
      }[]
    }
    const sample = products[0]
    expect(sample).toBeTruthy()
    const originalConfig = sample.garment_3d

    try {
      await page.goto(`${backendUrl}/app/login`, { waitUntil: "domcontentloaded" })
      await page.getByRole("textbox", { name: "Email" }).fill(ownerEmail)
      await page.getByPlaceholder("Password").fill(ownerPassword)
      await page.getByRole("button", { name: "Continue with Email" }).click()

      // Role-based landing: Owner lands directly on Store overview (/app/luxe-dashboard)
      await expect(page).toHaveURL(/\/app\/luxe-dashboard/, { timeout: 30_000 })
      await expect(
        page.getByRole("heading", { name: "Store overview" }),
      ).toBeVisible()

      const isMobile = (page.viewportSize()?.width ?? 1440) < 1024
      if (isMobile) {
        const mobileNav = page.getByRole("navigation", {
          name: "Mobile admin navigation",
        })
        await expect(mobileNav).toBeVisible()
        await mobileNav.getByRole("button", { name: "Menu" }).click()
      }

      // Sidebar: Classic Medusa tools collapsed at bottom; unified hubs visible cleanly
      const classicBtn = page.getByRole("button", {
        name: /Classic Medusa tools/,
      })
      await expect(classicBtn).toBeVisible()
      await expect(classicBtn).toHaveAttribute("aria-expanded", "false")
      await classicBtn.click()
      await expect(classicBtn).toHaveAttribute("aria-expanded", "true")

      if (isMobile) {
        await page.keyboard.press("Escape").catch(() => {})
      }

      // Navigate to Catalog, looks & 3D -> 360° Fit Studio tab
      await page.goto(`${backendUrl}/app/looks`, { waitUntil: "domcontentloaded" })
      await page.getByRole("button", { name: "360° Fit Studio" }).click()
      await expect(
        page.getByTestId("admin-mannequin-3d-preview"),
      ).toBeVisible({ timeout: 20_000 })
      await page.getByRole("button", { name: "Save 3D garment setup" }).click()
      await expect(
        page.getByText("Saved 3D garment settings to storefront."),
      ).toBeVisible({ timeout: 15_000 })

      // Unified Orders & dispatch workspace tabs work seamlessly
      await page.goto(`${backendUrl}/app/shipments`, { waitUntil: "domcontentloaded" })
      const ordersTabs = page.getByRole("navigation", {
        name: "Orders and dispatch views",
      })
      await expect(ordersTabs.getByRole("link", { name: "Returns & hygiene" })).toBeVisible()
      await expect(ordersTabs.getByRole("link", { name: "Payments & M-Pesa" })).toBeVisible()
    } finally {
      await request
        .patch(`${backendUrl}/admin/catalog-3d/${encodeURIComponent(sample.id)}`, {
          headers: { authorization: `Bearer ${token}` },
          data: originalConfig,
        })
        .catch(() => {})
    }
  })

  test("Storefront hero uses thumbnails & autoplay without play/pause, removes footer newsletter, fixes categories/cart/PDP & renders live 3D cloth mix-and-match", async ({
    page,
  }) => {
    await page.goto(`${storefrontUrl}/ke`, { waitUntil: "networkidle" })

    // Footer: newsletter form & subscribe button removed
    await expect(page.locator("#footer-newsletter-email")).toHaveCount(0)
    await expect(
      page.locator("footer").getByRole("button", { name: "Subscribe" }),
    ).toHaveCount(0)

    // Hero: no Play/Pause button; look-number controls contain thumbnail images
    await expect(
      page.getByRole("button", { name: /Play lookbook|Pause lookbook/ }),
    ).toHaveCount(0)
    const lookBtns = page.getByTestId("look-number")
    await expect(lookBtns.first()).toBeVisible()
    expect(await lookBtns.first().locator("img").count()).toBeGreaterThan(0)

    const isMobileViewport = (page.viewportSize()?.width ?? 1440) < 1024
    if (!isMobileViewport) {
      // Laptop hero fits comfortably within 1440x900 (or 1280x720) viewport without clipping CTA/controls
      const vpHeight = page.viewportSize()?.height ?? 900
      const ctaBox = await page.getByTestId("shop-the-look").boundingBox()
      const stageBarBox = await page.getByTestId("lookbook-stage-bar").boundingBox()
      expect(ctaBox).not.toBeNull()
      expect(stageBarBox).not.toBeNull()
      expect((ctaBox?.y ?? 0) + (ctaBox?.height ?? 0)).toBeLessThanOrEqual(vpHeight - 10)
      expect((stageBarBox?.y ?? 0) + (stageBarBox?.height ?? 0)).toBeLessThanOrEqual(vpHeight)

      // Test 1280x720 laptop viewport framing explicitly too
      const origSize = page.viewportSize()
      await page.setViewportSize({ width: 1280, height: 720 })
      const laptopCta = await page.getByTestId("shop-the-look").boundingBox()
      const laptopBar = await page.getByTestId("lookbook-stage-bar").boundingBox()
      expect((laptopCta?.y ?? 0) + (laptopCta?.height ?? 0)).toBeLessThanOrEqual(715)
      expect((laptopBar?.y ?? 0) + (laptopBar?.height ?? 0)).toBeLessThanOrEqual(720)
      if (origSize) await page.setViewportSize(origSize)
    }

    // Try This Look photorealistic Fit Preview starts as full_set in unbroken turntable mode before user edits pieces
    const look3d = page.getByTestId("lookbook-mannequin-3d")
    await expect(look3d).toBeVisible({ timeout: 20_000 })
    await expect(look3d).toHaveAttribute("data-coverage", "full_set")
    await expect(look3d).toHaveAttribute("data-fit-mode", "turntable")
    await expect(look3d).toHaveAttribute("data-angle-deg", "0")
    await expect(look3d.locator("canvas")).toHaveCount(0)

    const panel = page.getByTestId("look-pieces-panel")
    const firstPiece = panel.locator("[data-look-item-id]").nth(0)
    const secondPiece = panel.locator("[data-look-item-id]").nth(1)
    if ((await firstPiece.count()) > 0 && (await secondPiece.count()) > 0) {
      // Picking Bra colour switches focus to upper_only (Upper fit)
      const braCaramel = firstPiece.getByRole("radio", { name: "Caramel" })
      if ((await braCaramel.count()) > 0 && (await braCaramel.isEnabled())) {
        await braCaramel.focus()
        await braCaramel.press("Space")
        await expect(look3d).toHaveAttribute("data-coverage", "upper_only")
      }
      // Selecting Band 32 switches model body proportion live to xs-s
      const band32 = firstPiece.getByRole("radio", { name: "32" })
      if ((await band32.count()) > 0 && (await band32.isEnabled())) {
        await band32.focus()
        await band32.press("Space")
        await expect(look3d).toHaveAttribute("data-body-size", "xs-s")
      }
      // Selecting Cup B finishes Bra so it folds smoothly and transitions focus to Panties (lower_only)
      const cupB = firstPiece.getByRole("radio", { name: "B", exact: true })
      if ((await cupB.count()) > 0 && (await cupB.isEnabled())) {
        await cupB.focus()
        await cupB.press("Space")
        await expect(look3d).toHaveAttribute("data-coverage", "lower_only")
      }

      if (isMobileViewport) {
        await secondPiece.scrollIntoViewIfNeeded()
        await page.waitForTimeout(200)
        const previewRect = await look3d.evaluate((el) => {
          const r = el.getBoundingClientRect()
          return { top: r.top, bottom: r.bottom }
        })
        expect(previewRect.top).toBeGreaterThanOrEqual(75)
        expect(previewRect.top).toBeLessThanOrEqual(135)
        const secondTop = await secondPiece.evaluate((el) => el.getBoundingClientRect().top)
        expect(secondTop).toBeGreaterThanOrEqual(previewRect.bottom - 12)
      }

      // Moving to Panties switches focus to lower_only; completing look returns to full_set
      const editSecond = secondPiece.getByRole("button", { name: /Edit / })
      if ((await editSecond.count()) > 0) await editSecond.click()
      const pantyBlack = secondPiece.getByRole("radio", { name: "Black" })
      if ((await pantyBlack.count()) > 0 && (await pantyBlack.isEnabled())) {
        await pantyBlack.focus()
        await pantyBlack.press("Space")
        await expect(look3d).toHaveAttribute("data-coverage", "lower_only")
      }
      const pantyXL = secondPiece.getByRole("radio", { name: "XL" })
      if ((await pantyXL.count()) > 0 && (await pantyXL.isEnabled())) {
        await pantyXL.focus()
        await pantyXL.press("Space")
        await expect(look3d).toHaveAttribute("data-body-size", "l-xl")
        await expect(look3d).toHaveAttribute("data-coverage", "full_set")
      }

      // Focus toggle pill switches smoothly between Full / Upper / Lower on demand
      const focusUpperBtn = look3d.getByTestId("fit-focus-upper_only")
      if ((await focusUpperBtn.count()) > 0) {
        await focusUpperBtn.click()
        await expect(look3d).toHaveAttribute("data-coverage", "upper_only")
        await look3d.getByTestId("fit-focus-full_set").click()
        await expect(look3d).toHaveAttribute("data-coverage", "full_set")
      }

      const badges = look3d.getByTestId("mannequin-piece-badge")
      expect(await badges.count()).toBeGreaterThanOrEqual(2)
    }

    // Categories page: horizontal compact Sort row (items sit side-by-side)
    await page.goto(`${storefrontUrl}/ke/categories/lingerie`, {
      waitUntil: "networkidle",
    })
    const sortGroup = page.getByTestId("sort-by-container")
    await expect(sortGroup).toBeVisible()
    const sortBoxes = await sortGroup
      .getByTestId("radio-label")
      .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top))
    if (sortBoxes.length >= 2) {
      // First two sort options sit on the same horizontal row (within 6px)
      expect(Math.abs(sortBoxes[0] - sortBoxes[1])).toBeLessThan(8)
    }

    // PDP: upper_only for bra, lower_only for panties, full_set for pajamas; photorealistic 360 turntable + fallback
    await page.goto(`${storefrontUrl}/ke/products/seamless-everyday-panties`, {
      waitUntil: "networkidle",
    })
    await expect(page.getByText("Product details are not available yet.")).toHaveCount(0)
    const pdp3d = page.getByTestId("pdp-mannequin-3d")
    await expect(pdp3d).toBeVisible({ timeout: 20_000 })
    await expect(pdp3d).toHaveAttribute("data-coverage", "lower_only")
    await expect(pdp3d).toHaveAttribute("data-fit-mode", "turntable")
    await expect(pdp3d.locator("canvas")).toHaveCount(0)

    // Scrub via Back preset button and verify unbroken neutral silhouette frame renders cleanly
    await pdp3d.getByRole("button", { name: "Back", exact: true }).click()
    await expect(pdp3d).toHaveAttribute("data-angle-deg", "180")
    await expect(pdp3d).toHaveAttribute("data-silhouette", "seamless_brief")
    await expect(pdp3d.locator("img").last()).toHaveAttribute(
      "src",
      /(frame_0?4\.webp|^data:image\/(webp|png);base64,)/,
    )

    const cocoaRadio = page.getByRole("radio", { name: "Cocoa" })
    if ((await cocoaRadio.count()) > 0) {
      await cocoaRadio.focus()
      await cocoaRadio.press("Space")
      await expect(
        pdp3d.getByTestId("mannequin-piece-badge").first(),
      ).toContainText("Cocoa")
      // Fallback still shows a valid studio product photo (never broken)
      const imgLoaded = await pdp3d
        .locator("img")
        .first()
        .evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)
      expect(imgLoaded).toBe(true)
    }

    // Re-select Black so Laptop Cart drawer step below picks Black + size cleanly
    const blackRadio = page.getByRole("radio", { name: "Black" })
    if ((await blackRadio.count()) > 0) {
      await blackRadio.focus()
      await blackRadio.press("Space")
    }

    // Laptop Cart drawer & top-nav hover popup: crisp surface, single overlay, no double popup
    if ((page.viewportSize()?.width ?? 1440) >= 768) {
      const sizeRadio = page.getByRole("radio", { name: /^(XS|S|M|L|XL)$/i }).first()
      if ((await sizeRadio.count()) > 0) {
        await sizeRadio.focus()
        await sizeRadio.press("Space")
      }
      const addToBagBtn = page.getByTestId("add-product-button")
      if ((await addToBagBtn.count()) > 0 && (await addToBagBtn.isEnabled())) {
        await addToBagBtn.click()
        const bagHeading = page.getByText("Your bag", { exact: true })
        await expect(bagHeading).toBeVisible({ timeout: 15_000 })
        // Hover popup must NOT also auto-pop over the drawer at the same time
        await expect(page.getByTestId("nav-cart-dropdown")).not.toBeVisible()
        await page.getByRole("button", { name: "Close bag" }).click()
        await expect(bagHeading).not.toBeVisible({ timeout: 5_000 })

        const navBagLink = page.locator("header").getByTestId("nav-cart-link").first()
        await expect(navBagLink).toContainText("Bag (1)")
        await navBagLink.hover()
        const dropdown = page.getByTestId("nav-cart-dropdown")
        await expect(dropdown).toBeVisible({ timeout: 5_000 })
        await expect(dropdown.getByText("Your Bag")).toBeVisible()
        const bgColor = await dropdown.evaluate((el) => getComputedStyle(el).backgroundColor)
        expect(bgColor).not.toBe("rgba(0, 0, 0, 0)")
      }
    }

    await page.goto(`${storefrontUrl}/ke/products/cloud-wireless-tshirt-bra`, {
      waitUntil: "networkidle",
    })
    const braFit = page.getByTestId("pdp-mannequin-3d")
    // Default start angle is always 0° Front
    await expect(braFit).toHaveAttribute("data-angle-deg", "0")
    await expect(braFit).toHaveAttribute("data-coverage", "upper_only")
    await expect(braFit).toHaveAttribute("data-silhouette", "seamless_bra")
    await expect(braFit).toHaveAttribute("data-fit-mode", "turntable")
    await braFit.getByRole("button", { name: "Side", exact: true }).click()
    await expect(braFit).toHaveAttribute("data-angle-deg", "90")
    await expect(braFit.locator("img").last()).toHaveAttribute(
      "src",
      /(frame_0?2\.webp|^data:image\/(webp|png);base64,)/,
    )

    // Relaxed Cotton Boxer Shorts PDP: first in-stock color (Ivory) pre-selected, 0° Front default, Color before Size, picking XL enables CTA immediately
    await page.goto(`${storefrontUrl}/ke/products/lounge-boxer-shorts`, {
      waitUntil: "networkidle",
    })
    const boxer3d = page.getByTestId("pdp-mannequin-3d")
    await expect(boxer3d).toHaveAttribute("data-silhouette", "boxer_short")
    await expect(boxer3d).toHaveAttribute("data-angle-deg", "0")
    await expect(page.getByRole("radio", { name: "Ivory", exact: true })).toBeChecked()
    const boxerLegends = await page.locator("form fieldset legend").evaluateAll((els) =>
      els.map((el) => (el.textContent || "").trim()),
    )
    expect(boxerLegends[0]).toMatch(/^Color/i)
    expect(boxerLegends[1]).toMatch(/^Size/i)
    const xlRadio = page.getByRole("radio", { name: "XL", exact: true })
    await xlRadio.focus()
    await xlRadio.press("Space")
    await expect(xlRadio).toBeChecked()
    await expect(boxer3d).toHaveAttribute("data-body-size", "l-xl")
    await expect(page.getByTestId("add-product-button")).toBeEnabled()
    await expect(page.getByTestId("add-product-button")).toContainText(/Add to bag/)
    await expect(page.getByTestId("pdp-sticky-summary")).toContainText("Ivory · XL")
    const boxerImgs = await page
      .locator("img")
      .evaluateAll((imgs) =>
        imgs.map((i) =>
          decodeURIComponent(
            `${i.getAttribute("src") || ""} ${i.getAttribute("srcset") || ""}`,
          ),
        ),
      )
    expect(boxerImgs.some((src) => src.includes("boxer-shorts-packshot.jpeg"))).toBe(true)

    // Live 360° silhouettes vs hard ban on duplicate flat-lay "STUDIO LOOK" cards
    await page.goto(`${storefrontUrl}/ke/products/ribbed-modal-boy-shorts`, {
      waitUntil: "networkidle",
    })
    const boyshortFit = page.getByTestId("pdp-mannequin-3d")
    await expect(boyshortFit).toHaveAttribute("data-silhouette", "boyshort")
    await expect(boyshortFit).toHaveAttribute("data-fit-mode", "turntable")

    await page.goto(`${storefrontUrl}/ke/products/christmas-tartan-pajamas`, {
      waitUntil: "networkidle",
    })
    const pajamaFit = page.getByTestId("pdp-mannequin-3d")
    await expect(pajamaFit).toHaveAttribute("data-coverage", "full_set")
    await expect(pajamaFit).toHaveAttribute("data-silhouette", "pajama_set")
    await expect(pajamaFit).toHaveAttribute("data-fit-mode", "turntable")

    await page.goto(`${storefrontUrl}/ke/products/champagne-satin-pajamas`, {
      waitUntil: "networkidle",
    })
    const satinPajamaFit = page.getByTestId("pdp-mannequin-3d")
    await expect(satinPajamaFit).toHaveAttribute("data-coverage", "full_set")
    await expect(satinPajamaFit).toHaveAttribute("data-silhouette", "pajama_set")
    await expect(satinPajamaFit).toHaveAttribute("data-fit-mode", "turntable")
    await expect(satinPajamaFit).toHaveAttribute("data-angle-deg", "0")

    // Verify newly built 360° human silhouettes across all remaining wearables
    for (const [handle, sil, coverage] of [
      ["seamless-thongs", "thong", "lower_only"],
      ["delicate-lace-gstring", "g_string", "lower_only"],
      ["lift-boob-tape-kit", "boob_tape", "upper_only"],
      ["scalloped-lace-bralette", "bralette", "upper_only"],
    ] as const) {
      await page.goto(`${storefrontUrl}/ke/products/${handle}`, {
        waitUntil: "networkidle",
      })
      const fit = page.getByTestId("pdp-mannequin-3d")
      await expect(fit).toHaveAttribute("data-silhouette", sil)
      await expect(fit).toHaveAttribute("data-coverage", coverage)
      await expect(fit).toHaveAttribute("data-fit-mode", "turntable")
      await expect(fit).toHaveAttribute("data-angle-deg", "0")
    }

    // Non-wearable products without human 360° never show a duplicate flat-lay "STUDIO LOOK" box
    for (const handle of [
      "period-care-comfort-box",
      "luxury-night-in-gift-box",
    ]) {
      await page.goto(`${storefrontUrl}/ke/products/${handle}`, {
        waitUntil: "networkidle",
      })
      await expect(page.getByTestId("pdp-mannequin-3d")).toHaveCount(0)
      await expect(page.getByText("STUDIO LOOK")).toHaveCount(0)
    }

    // Scalloped Sexy Lace Bikini Panties displays panty-only flat-lay AND live lace 360° preview
    await page.goto(`${storefrontUrl}/ke/products/sexy-lace-bikini-panties`, {
      waitUntil: "networkidle",
    })
    await expect(page.getByTestId("pdp-mannequin-3d")).toHaveAttribute("data-silhouette", "lace_bikini")
    await expect(page.getByTestId("pdp-mannequin-3d")).toHaveAttribute("data-fit-mode", "turntable")
    const laceImgs = await page
      .locator("img")
      .evaluateAll((imgs) =>
        imgs.map((i) =>
          decodeURIComponent(
            `${i.getAttribute("src") || ""} ${i.getAttribute("srcset") || ""}`,
          ),
        ),
      )
    expect(laceImgs.some((src) => src.includes("lace-bikini-panties.jpeg"))).toBe(true)

    // Storefront QuickAdd "Choose options" drawer: No-Show Seamless Thongs now opens real 360° thong turntable with single smooth scroll
    await page.goto(`${storefrontUrl}/ke/store`, { waitUntil: "networkidle" })
    const thongsBtn = page
      .getByRole("button", { name: "Choose a size for No-Show Seamless Thongs" })
      .first()
    await expect(thongsBtn).toBeVisible({ timeout: 15_000 })
    await thongsBtn.click()
    await expect(page.getByRole("heading", { name: "Choose options" })).toBeVisible({ timeout: 10_000 })
    const thongFitToggle = page.getByRole("button", { name: "360° Fit Preview" })
    await expect(thongFitToggle).toBeVisible({ timeout: 10_000 })
    const scrollBody = page.getByTestId("quick-add-scroll-body")
    await expect(scrollBody).toBeVisible()
    const scrollHeight = await scrollBody.evaluate((el) => el.getBoundingClientRect().height)
    expect(scrollHeight).toBeGreaterThanOrEqual(180)
    await thongFitToggle.click()
    const thongModal3d = page.getByTestId("quick-add-mannequin-3d")
    await expect(thongModal3d).toHaveAttribute("data-silhouette", "thong")
    await expect(thongModal3d).toHaveAttribute("data-fit-mode", "turntable")
    await page.getByRole("button", { name: "Close options" }).click()

    // Soft Modal Boy Shorts QuickAdd drawer: has real 360° Fit Preview AND keeps Color swatches reachable
    const boyshortsBtn = page
      .getByRole("button", { name: "Choose a size for Soft Modal Boy Shorts" })
      .first()
    if ((await boyshortsBtn.count()) > 0) {
      await boyshortsBtn.click()
      const fitToggle = page.getByRole("button", { name: "360° Fit Preview" })
      await expect(fitToggle).toBeVisible({ timeout: 10_000 })
      await fitToggle.click()
      const modal3d = page.getByTestId("quick-add-mannequin-3d")
      await expect(modal3d).toBeVisible({ timeout: 10_000 })
      await expect(modal3d).toHaveAttribute("data-silhouette", "boyshort")
      await expect(modal3d).toHaveAttribute("data-fit-mode", "turntable")
      await page.getByRole("button", { name: "Close options" }).click()
    }
  })

  test("Non-owner Staff user lands on Orders & dispatch (/app/shipments) at login", async ({
    browser,
    request,
  }, testInfo) => {
    if (!ownerEmail || !ownerPassword) {
      throw new Error("Local owner credentials are required.")
    }
    const ownerToken = await signInAdminApi(request, ownerEmail, ownerPassword)
    const suffix = randomUUID().slice(0, 8)
    const staffEmail = `e2e-landing-${suffix}@luxe-lace.test`
    const staffPassword = `Landing-${randomUUID()}!`

    const inviteRes = await request.post(`${backendUrl}/admin/invites`, {
      headers: { authorization: `Bearer ${ownerToken}` },
      data: { email: staffEmail },
    })
    expect(inviteRes.ok(), await inviteRes.text()).toBeTruthy()
    const { invite } = (await inviteRes.json()) as { invite: { token: string } }

    const regRes = await request.post(`${backendUrl}/auth/user/emailpass/register`, {
      data: { email: staffEmail, password: staffPassword },
    })
    expect(regRes.ok(), await regRes.text()).toBeTruthy()
    const { token: regToken } = (await regRes.json()) as { token: string }

    const acceptRes = await request.post(
      `${backendUrl}/admin/invites/accept?token=${encodeURIComponent(invite.token)}`,
      {
        headers: { authorization: `Bearer ${regToken}` },
        data: { email: staffEmail, first_name: "Staff", last_name: suffix },
      },
    )
    expect(acceptRes.ok(), await acceptRes.text()).toBeTruthy()
    const { user } = (await acceptRes.json()) as { user: { id: string } }

    const rolesRes = await request.get(`${backendUrl}/admin/admin-access/roles`, {
      headers: { authorization: `Bearer ${ownerToken}` },
    })
    expect(rolesRes.ok()).toBeTruthy()
    const { roles } = (await rolesRes.json()) as { roles: { id: string; slug: string }[] }
    const staffRole = roles.find((r) => r.slug === "staff")
    expect(staffRole).toBeTruthy()

    const assignRes = await request.post(
      `${backendUrl}/admin/admin-access/users/${encodeURIComponent(user.id)}/roles`,
      {
        headers: { authorization: `Bearer ${ownerToken}` },
        data: { role_id: staffRole!.id },
      },
    )
    expect(assignRes.ok(), await assignRes.text()).toBeTruthy()

    const viewport =
      testInfo.project.name === "mobile"
        ? { width: 390, height: 844 }
        : { width: 1440, height: 900 }
    const ctx = await browser.newContext({ viewport })
    try {
      const page = await ctx.newPage()
      await page.goto(`${backendUrl}/app/login`, { waitUntil: "domcontentloaded" })
      await page.getByRole("textbox", { name: "Email" }).fill(staffEmail)
      await page.getByPlaceholder("Password").fill(staffPassword)
      await page.getByRole("button", { name: "Continue with Email" }).click()

      await expect(page).toHaveURL(/\/app\/shipments/, { timeout: 30_000 })
      await expect(
        page.getByRole("heading", { name: /Shipments|Orders & dispatch/i }),
      ).toBeVisible({ timeout: 15_000 })
    } finally {
      await ctx.close().catch(() => {})
      await request
        .delete(`${backendUrl}/admin/users/${encodeURIComponent(user.id)}`, {
          headers: { authorization: `Bearer ${ownerToken}` },
        })
        .catch(() => {})
    }
  })
})
