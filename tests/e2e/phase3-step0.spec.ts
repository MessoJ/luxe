import { existsSync } from "node:fs";
import {
  expect,
  test,
  type APIRequestContext,
  type Locator,
  type Page,
} from "@playwright/test";

for (const path of [
  ".env",
  "apps/backend/.env",
  "apps/storefront/.env.local",
]) {
  if (existsSync(path)) {
    process.loadEnvFile(path);
  }
}

const backendUrl =
  process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ?? "http://127.0.0.1:9000";
const storefrontUrl = process.env.E2E_STOREFRONT_URL ?? "http://localhost:8000";
const publishableKey =
  process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY ??
  process.env.MEDUSA_PUBLISHABLE_KEY;

type StoreProduct = {
  id: string;
  handle: string;
  title: string;
  metadata?: Record<string, unknown>;
  options: Array<{ id: string; title: string }>;
  variants: Array<{
    id: string;
    sku: string;
    inventory_quantity: number;
    options: Array<{ value: string }>;
    calculated_price?: {
      calculated_amount: number;
      original_amount?: number;
      currency_code: string;
    };
  }>;
};

const storeHeaders = () => {
  if (!publishableKey) {
    throw new Error("Store API publishable key is not configured.");
  }

  return { "x-publishable-api-key": publishableKey };
};

async function getRegionId(request: APIRequestContext) {
  const response = await request.get(`${backendUrl}/store/regions`, {
    headers: storeHeaders(),
  });
  expect(response.ok()).toBeTruthy();
  const body = await response.json();
  const region = body.regions?.find(
    (candidate: { currency_code: string }) =>
      candidate.currency_code.toLowerCase() === "kes",
  );

  if (!region?.id) {
    throw new Error("The Store API does not expose a KES region.");
  }

  return region.id as string;
}

async function getProduct(
  request: APIRequestContext,
  handle: string,
  regionId: string,
) {
  const query = new URLSearchParams({
    handle,
    region_id: regionId,
    fields:
      "+metadata,+variants.calculated_price,+variants.inventory_quantity,*variants.options,*options",
  });
  const response = await request.get(
    `${backendUrl}/store/products?${query.toString()}`,
    { headers: storeHeaders() },
  );
  expect(response.ok()).toBeTruthy();
  const body = await response.json();
  const product = body.products?.[0] as StoreProduct | undefined;

  if (!product) {
    throw new Error(`The Store API has no published product for "${handle}".`);
  }

  return product;
}

async function chooseOption(page: Page, value: string) {
  const radio = page.getByRole("radio", { name: value, exact: true });
  const id = await radio.getAttribute("id");

  if (!id) {
    throw new Error(`The product page has no selectable option "${value}".`);
  }

  await page.locator(`label[for="${id}"]`).click();
  await expect(radio).toBeChecked();
}

async function selectVariant(
  page: Page,
  product: StoreProduct,
  variant: StoreProduct["variants"][number],
) {
  for (const [index] of product.options.entries()) {
    const value = variant.options[index]?.value;
    if (!value) {
      throw new Error(`Variant "${variant.sku}" has incomplete options.`);
    }
    await chooseOption(page, value);
  }
}

async function expectImageLoaded(image: Locator) {
  await expect(image).toBeVisible();
  await expect
    .poll(() =>
      image.evaluate((element) => (element as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0);
}

function contrastRatio(foreground: string, background: string) {
  const luminance = (color: string) => {
    const channels = color
      .match(/[\d.]+/g)
      ?.slice(0, 3)
      .map(Number);
    if (!channels || channels.length !== 3) {
      throw new Error(`Unsupported computed color: ${color}`);
    }

    const linear = channels.map((channel) => {
      const value = channel / 255;
      return value <= 0.04045
        ? value / 12.92
        : ((value + 0.055) / 1.055) ** 2.4;
    });

    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  };

  const [light, dark] = [luminance(foreground), luminance(background)].sort(
    (left, right) => right - left,
  );
  return (light + 0.05) / (dark + 0.05);
}

test.describe("Phase 3 Step 0 acceptance", () => {
  test("selected bra size is readable and the PDP has one Add button", async ({
    page,
    request,
  }) => {
    const regionId = await getRegionId(request);
    const bra = await getProduct(
      request,
      "cloud-wireless-tshirt-bra",
      regionId,
    );
    const variant = bra.variants.find(
      (candidate) =>
        candidate.inventory_quantity > 0 &&
        candidate.options.some((option) => option.value === "34") &&
        candidate.options.some((option) => option.value === "C"),
    );

    if (!variant) {
      throw new Error("The Store API has no in-stock 34C bra variant.");
    }

    await page.goto(`${storefrontUrl}/ke/products/${bra.handle}`, {
      waitUntil: "commit",
    });
    await selectVariant(page, bra, variant);

    const band = page.getByRole("radio", { name: "34", exact: true });
    const id = await band.getAttribute("id");
    if (!id) {
      throw new Error("The selected bra band has no associated label.");
    }

    const selectedCell = page.locator(`label[for="${id}"]`);
    await expect(selectedCell).toBeVisible();
    await expect(selectedCell).toHaveText("34");
    await expect(selectedCell).toHaveCSS("color", "rgb(255, 255, 255)");
    const colors = await selectedCell.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        foreground: style.color,
        background: style.backgroundColor,
      };
    });
    expect(colors.foreground).toBe("rgb(255, 255, 255)");
    expect(
      contrastRatio(colors.foreground, colors.background),
    ).toBeGreaterThanOrEqual(4.5);
    await expect(page.getByTestId("add-product-button")).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Add to bag" })).toHaveCount(
      1,
    );
    await expect(page.getByTestId("product-availability")).toHaveCount(0);
  });

  test("gallery hero is prioritized, blurred before load, and has no progress line", async ({
    page,
    request,
  }) => {
    const regionId = await getRegionId(request);
    const bra = await getProduct(
      request,
      "cloud-wireless-tshirt-bra",
      regionId,
    );
    let releaseImage: (() => void) | undefined;
    let reportIntercept: (() => void) | undefined;
    const imageGate = new Promise<void>((resolve) => {
      releaseImage = resolve;
    });
    const interceptedImage = new Promise<void>((resolve) => {
      reportIntercept = resolve;
    });

    await page.route("**/static/*-pdpGallery-*.webp", async (route) => {
      reportIntercept?.();
      await imageGate;
      await route.continue();
    });

    try {
      await page.goto(`${storefrontUrl}/ke/products/${bra.handle}`, {
        waitUntil: "commit",
      });
      const hero = page.getByTestId("product-gallery").locator("img").first();
      await expect(hero).toBeVisible();
      await interceptedImage;
      const preloadedImageSrcSets = await page
        .locator('link[rel="preload"][as="image"]')
        .evaluateAll((links) =>
          links.map(
            (link) =>
              link.getAttribute("imagesrcset") ??
              link.getAttribute("href") ??
              "",
          ),
        );
      const heroSource = await hero.evaluate(
          (image) => (image as HTMLImageElement).src,
      );
      expect(heroSource).toMatch(/\/static\/.*pdpGallery-\d+\.webp$/);
      expect(
        preloadedImageSrcSets.some((srcSet) =>
          srcSet.includes(heroSource),
        ),
      ).toBe(true);
      const placeholder = await hero.evaluate(
        (element) => getComputedStyle(element).backgroundImage,
      );
      expect(placeholder).toContain("data:image/svg+xml");
      await expect(
        page.getByTestId("product-gallery").locator('[class~="h-0.5"]'),
      ).toHaveCount(0);
    } finally {
      releaseImage?.();
    }

    await expectImageLoaded(
      page.getByTestId("product-gallery").locator("img").first(),
    );
  });

  test("Add to bag shows the added product on mobile and desktop", async ({
    page,
    request,
  }, testInfo) => {
    const regionId = await getRegionId(request);
    const product = await getProduct(
      request,
      "seamless-everyday-panties",
      regionId,
    );
    const variant = product.variants.find(
      (candidate) => candidate.inventory_quantity > 0,
    );

    if (!variant) {
      throw new Error(
        "The Store API has no in-stock everyday panties variant.",
      );
    }

    await page.goto(`${storefrontUrl}/ke/products/${product.handle}`);
    await selectVariant(page, product, variant);
    await expect(page.getByTestId("add-product-button")).toHaveCount(1);
    await page.getByTestId("add-product-button").click();
    await expect(page.getByTestId("add-product-button")).toHaveText(
      "Add to bag",
      {
        timeout: 30_000,
      },
    );

    if (testInfo.project.name === "mobile") {
      const bag = page.getByRole("dialog", { name: "Your bag" });
      await expect(bag).toBeVisible({ timeout: 30_000 });
      await expect(bag.getByTestId("cart-item")).toContainText(product.title);
      await expect(page).toHaveURL(new RegExp(`/products/${product.handle}`));
    } else {
      const desktopBag = page.getByTestId("nav-cart-link");
      await expect(desktopBag).toContainText("Bag (1)");
      await page.goto(`${storefrontUrl}/ke/cart`);
      await expect(
        page
          .getByTestId("product-row")
          .filter({ hasText: product.title }),
      ).toBeVisible();
    }
  });

  test("checkout summary prices and address form stay readable", async ({
    page,
    request,
  }, testInfo) => {
    const regionId = await getRegionId(request);
    const bra = await getProduct(
      request,
      "cloud-wireless-tshirt-bra",
      regionId,
    );
    const compareAtPrice = bra.metadata?.compare_at_price_kes;
    const variant = bra.variants.find(
      (candidate) =>
        candidate.inventory_quantity > 0 &&
        typeof compareAtPrice === "number" &&
        candidate.calculated_price != null &&
        candidate.calculated_price.calculated_amount < compareAtPrice,
    );

    if (!variant) {
      throw new Error("The Store API has no discounted in-stock bra variant.");
    }

    await page.goto(`${storefrontUrl}/ke/products/${bra.handle}`, {
      waitUntil: "commit",
    });
    await selectVariant(page, bra, variant);
    await page.getByTestId("add-product-button").click();
    await expect(page.getByTestId("add-product-button")).toHaveText(
      "Add to bag",
      {
        timeout: 30_000,
      },
    );
    if (testInfo.project.name === "mobile") {
      await expect(page.getByRole("dialog", { name: "Your bag" })).toBeVisible({
        timeout: 30_000,
      });
      await page.getByRole("button", { name: "Close bag" }).click();
    } else {
      await expect(page.getByTestId("nav-cart-link")).toContainText("Bag (1)");
    }

    await page.goto(`${storefrontUrl}/ke/checkout?step=address`, {
      waitUntil: "commit",
    });
    const panel = page.getByTestId("shipping-address-form-panel");
    await expect(panel).toBeVisible();
    const [panelBounds, inputBounds] = await Promise.all([
      panel.boundingBox(),
      page.getByTestId("shipping-first-name-input").boundingBox(),
    ]);
    if (!panelBounds || !inputBounds) {
      throw new Error("Checkout address panel is missing its layout bounds.");
    }
    expect(inputBounds.x).toBeGreaterThan(panelBounds.x + 8);

    const billingCheckbox = page.getByTestId("billing-address-checkbox");
    const packagingCheckbox = page.getByTestId("discreet-packaging-checkbox");
    const checkboxStyles = await Promise.all(
      [billingCheckbox, packagingCheckbox].map((checkbox) =>
        checkbox.evaluate((element) => {
          const style = getComputedStyle(element);
          return {
            width: style.width,
            height: style.height,
            borderRadius: style.borderRadius,
            accentColor: style.accentColor,
          };
        }),
      ),
    );
    expect(checkboxStyles[0]).toEqual(checkboxStyles[1]);

    const deliveryArea = page.getByTestId("shipping-city-select");
    await expect(deliveryArea).toHaveAttribute("required", "");
    await expect(deliveryArea).toHaveAttribute("aria-required", "true");
    const deliveryLabel = page.locator('label[for="shipping_address.city"]');
    await expect(deliveryLabel).toContainText("Delivery area or town");
    await expect(deliveryLabel).toContainText("*");
    const firstNameLabel = page.locator(
      'label[for="shipping_address.first_name"]',
    );
    const [deliveryLabelStyle, firstNameLabelStyle] = await Promise.all(
      [deliveryLabel, firstNameLabel].map((label) =>
        label.evaluate((element) => {
          const style = getComputedStyle(element);
          return {
            color: style.color,
            fontSize: style.fontSize,
            fontWeight: style.fontWeight,
            lineHeight: style.lineHeight,
          };
        }),
      ),
    );
    expect(deliveryLabelStyle).toEqual(firstNameLabelStyle);

    const row = page
      .getByTestId("items-table")
      .getByTestId("product-row")
      .filter({ hasText: bra.title });
    await expect(row).toBeVisible();
    await expect(row.getByTestId("product-unit-price")).toHaveCount(1);
    await expect(row.getByTestId("product-price")).toHaveCount(1);
    await expect(row.getByTestId("product-unit-original-price")).toHaveCount(1);
    await expect(row.getByTestId("product-original-price")).toHaveCount(1);
    const productTitle = row.getByTestId("product-title");
    const titleMetrics = await productTitle.evaluate((element) => {
      const style = getComputedStyle(element);
      const bounds = element.getBoundingClientRect();
      return {
        height: bounds.height,
        width: bounds.width,
        lineHeight: Number.parseFloat(style.lineHeight),
        overflowWrap: style.overflowWrap,
        wordBreak: style.wordBreak,
      };
    });
    if (!titleMetrics.width || !titleMetrics.lineHeight) {
      throw new Error("Checkout product name is missing its layout bounds.");
    }
    expect(titleMetrics.width).toBeGreaterThan(100);
    expect(titleMetrics.height).toBeLessThanOrEqual(
      titleMetrics.lineHeight * 2 + 1,
    );
    expect(titleMetrics.wordBreak).not.toBe("break-all");
    expect(titleMetrics.overflowWrap).not.toBe("anywhere");
  });

  test("sign-in copy is sentence case and starter attribution is absent", async ({
    page,
  }) => {
    await page.goto(`${storefrontUrl}/ke/account`);
    await expect(page.getByTestId("login-page")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Welcome back", exact: true }),
    ).toBeVisible();
    await expect(page.locator("body")).toContainText(
      "Sign in to view your orders and account details.",
    );
    await expect(page.locator("body")).not.toContainText(
      "Sign in to access an enhanced shopping experience",
    );
    await expect(page.locator("body")).not.toContainText("Powered by");
  });

  test("catalog navigation follows its responsive route", async (
    { page },
    testInfo,
  ) => {
    await page.goto(`${storefrontUrl}/ke/store`);
    const mobileDock = page.getByRole("navigation", {
      name: "Primary navigation",
    });
    if (testInfo.project.name === "desktop") {
      await expect(mobileDock).toHaveCount(0);
      return;
    }

    const homeLink = page.getByRole("link", { name: "Home", exact: true });
    await expect(homeLink).toBeVisible();
    await expect(homeLink).not.toHaveAttribute("aria-current", "page");
  });
});
