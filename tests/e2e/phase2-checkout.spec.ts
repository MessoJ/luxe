import { existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import {
  expect,
  test,
  type APIRequestContext,
  type APIResponse,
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

async function responseBody(response: APIResponse) {
  const body = await response.text();
  expect(response.ok(), body).toBeTruthy();
  return JSON.parse(body) as Record<string, unknown>;
}

type StoreProduct = {
  id: string;
  handle: string;
  title: string;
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

type StoreCart = {
  id: string;
  currency_code: string;
  total: number;
  item_total: number;
  discount_total: number;
  shipping_total: number;
  tax_total: number;
  email?: string;
  items: Array<{
    id: string;
    quantity: number;
    variant_id: string;
    product_title: string;
  }>;
  promotions?: Array<{ code?: string }>;
  payment_collection?: {
    payment_sessions?: Array<{
      id: string;
      provider_id: string;
      data?: Record<string, unknown>;
    }>;
  };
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
      "+variants.calculated_price,+variants.inventory_quantity,*variants.options,*options",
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

async function getShippingAreas(request: APIRequestContext) {
  const response = await request.get(`${backendUrl}/store/shipping-areas`, {
    headers: storeHeaders(),
  });
  expect(response.ok()).toBeTruthy();
  const body = await response.json();
  const areas = body.shipping_areas as Array<{
    city: string;
    label: string;
    provinceCode: string;
  }>;

  if (!areas?.length) {
    throw new Error("The Store API returned no shipping areas.");
  }

  return areas;
}

async function getCart(
  request: APIRequestContext,
  cartId: string,
): Promise<StoreCart> {
  const query = new URLSearchParams({
    fields:
      "id,currency_code,total,item_total,discount_total,shipping_total,tax_total,email,*items,*promotions,*payment_collection.payment_sessions",
  });
  const response = await request.get(
    `${backendUrl}/store/carts/${cartId}?${query.toString()}`,
    { headers: storeHeaders() },
  );
  expect(response.ok()).toBeTruthy();
  const body = await response.json();
  if (!body.cart) {
    throw new Error("The Store API did not return the requested cart.");
  }
  return body.cart as StoreCart;
}

async function getCartId(page: Page) {
  let cartId: string | undefined;
  await expect
    .poll(async () => {
      const cookie = (await page.context().cookies(storefrontUrl)).find(
        (candidate) => candidate.name === "_medusa_cart_id",
      );
      cartId = cookie?.value;
      return Boolean(cartId);
    })
    .toBe(true);

  if (!cartId) {
    throw new Error("The storefront did not persist a cart ID.");
  }

  return cartId;
}

async function getAdminToken(
  request: APIRequestContext,
  email: string,
  password: string,
) {
  const response = await request.post(`${backendUrl}/auth/user/emailpass`, {
    data: { email, password },
  });
  const body = await responseBody(response);
  const token = body.token;
  if (typeof token !== "string") {
    throw new Error("The owner fixture login did not return a JWT.");
  }
  return token;
}

async function createConfirmedOrder(
  request: APIRequestContext,
  customer?: { id: string; email: string },
) {
  const regionId = await getRegionId(request);
  const product = await getProduct(request, "cloud-wireless-tshirt-bra", regionId);
  const variant = product.variants.find(
    (candidate) =>
      candidate.inventory_quantity > 0 &&
      candidate.options.every((option) => Boolean(option.value)),
  );
  if (!variant) {
    throw new Error("The synthetic confirmed-order fixture needs an in-stock variant.");
  }
  const email = process.env.LOCAL_OWNER_EMAIL;
  const password = process.env.LOCAL_OWNER_PASSWORD;
  if (!email || !password) {
    throw new Error("Local owner credentials are required for draft-order fixtures.");
  }

  const token = await getAdminToken(request, email, password);
  const adminHeaders = { authorization: `Bearer ${token}` };

  const salesChannelsResponse = await request.get(
    `${backendUrl}/admin/sales-channels`,
    { headers: adminHeaders },
  );
  expect(salesChannelsResponse.ok()).toBeTruthy();
  const salesChannelsBody = await salesChannelsResponse.json();
  const salesChannel = salesChannelsBody.sales_channels?.find(
    (candidate: { is_disabled?: boolean }) => !candidate.is_disabled,
  ) as { id: string } | undefined;
  if (!salesChannel?.id) {
    throw new Error("The synthetic fixture could not find an enabled sales channel.");
  }

  const shippingOptionsResponse = await request.get(
    `${backendUrl}/admin/shipping-options`,
    { headers: adminHeaders },
  );
  expect(shippingOptionsResponse.ok()).toBeTruthy();
  const shippingOptionsBody = await shippingOptionsResponse.json();
  const shippingOption = shippingOptionsBody.shipping_options?.find(
    (candidate: { name?: string }) =>
      candidate.name === "Nairobi Doorstep Rider (Standard)",
  ) as { id: string } | undefined;
  if (!shippingOption?.id) {
    throw new Error("The synthetic fixture could not find the Nairobi standard shipping option.");
  }

  const draftResponse = await request.post(`${backendUrl}/admin/draft-orders`, {
    headers: adminHeaders,
    data: {
      sales_channel_id: salesChannel.id,
      email: customer?.email ?? "e2e-confirmed@example.com",
      ...(customer ? { customer_id: customer.id } : {}),
      region_id: regionId,
      currency_code: "kes",
      shipping_methods: [
        {
          name: "Nairobi Doorstep Rider (Standard)",
          shipping_option_id: shippingOption.id,
          amount: 300,
          data: { method_code: "nairobi-doorstep-standard" },
        },
      ],
      shipping_address: {
        first_name: "Synthetic",
        last_name: "Customer",
        address_1: "1 Test Lane",
        city: "Westlands",
        country_code: "ke",
        province: "ke-30",
        postal_code: "00100",
        phone: "+254700000000",
      },
      billing_address: {
        first_name: "Synthetic",
        last_name: "Customer",
        address_1: "1 Test Lane",
        city: "Westlands",
        country_code: "ke",
        province: "ke-30",
        postal_code: "00100",
        phone: "+254700000000",
      },
      metadata: { discreet_packaging: true },
      items: [
        {
          title: "Synthetic Confirmed Product",
          variant_id: variant.id,
          unit_price: variant.calculated_price?.calculated_amount ?? 2200,
          quantity: 1,
        },
      ],
    },
  });
  if (!draftResponse.ok()) {
    throw new Error(
      `Synthetic draft order failed (${draftResponse.status()}): ${await draftResponse.text()}`,
    );
  }
  const draftBody = await draftResponse.json();
  const draftOrderId = draftBody.draft_order?.id as string | undefined;
  if (!draftOrderId) {
    throw new Error("The Admin API did not create the synthetic draft order.");
  }

  const convertResponse = await request.post(
    `${backendUrl}/admin/draft-orders/${draftOrderId}/convert-to-order`,
    { headers: adminHeaders, data: {} },
  );
  if (!convertResponse.ok()) {
    throw new Error(
      `Synthetic draft conversion failed (${convertResponse.status()}): ${await convertResponse.text()}`,
    );
  }
  const convertedBody = await convertResponse.json();
  const orderId =
    convertedBody.order?.id ??
    convertedBody.draft_order?.order_id ??
    convertedBody.id;
  if (typeof orderId !== "string") {
    throw new Error("The Admin API did not return a confirmed synthetic order ID.");
  }
  return orderId;
}

async function createE2ECustomer(request: APIRequestContext) {
  const email = `phase5-tracking-${randomUUID()}@example.test`;
  const password = `Phase5-${randomUUID()}!`;
  const registration = await request.post(
    `${backendUrl}/auth/customer/emailpass/register`,
    {
      headers: storeHeaders(),
      data: { email, password },
    },
  );
  const registrationBody = await responseBody(registration);
  const registrationToken = registrationBody.token;
  if (typeof registrationToken !== "string") {
    throw new Error("Customer registration did not return a registration token.");
  }

  await responseBody(
    await request.post(`${backendUrl}/store/customers`, {
      headers: {
        ...storeHeaders(),
        authorization: `Bearer ${registrationToken}`,
      },
      data: {
        email,
        first_name: "Phase Five",
        last_name: "Tracking",
      },
    }),
  );

  const login = await request.post(`${backendUrl}/auth/customer/emailpass`, {
    headers: storeHeaders(),
    data: { email, password },
  });
  const loginBody = await responseBody(login);
  const token = loginBody.token;
  if (typeof token !== "string") {
    throw new Error("Customer login did not return an authentication token.");
  }

  const customerBody = await responseBody(
    await request.get(`${backendUrl}/store/customers/me`, {
      headers: {
        ...storeHeaders(),
        authorization: `Bearer ${token}`,
      },
    }),
  );
  const customer = customerBody.customer as { id?: string } | undefined;
  if (!customer?.id) {
    throw new Error("Customer session did not resolve a customer record.");
  }

  return { id: customer.id, email, token };
}

async function setCustomerCookie(page: Page, token: string) {
  const storefront = new URL(storefrontUrl);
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
  ]);
}

async function expectImageLoaded(image: Locator) {
  await expect(image).toBeVisible();
  await expect
    .poll(() =>
      image.evaluate((element) => (element as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0);
}

async function chooseOption(page: Page, value: string) {
  const radio = page.getByRole("radio", { name: value, exact: true });
  const id = await radio.getAttribute("id");

  if (!id) {
    throw new Error(`The product page has no selectable option "${value}".`);
  }

  const label = page.locator(`label[for="${id}"]`);
  await label.scrollIntoViewIfNeeded();
  await label.click();
  await expect(radio).toBeChecked();
}

function optionValuesForVariant(
  product: StoreProduct,
  variant: StoreProduct["variants"][number],
): Record<string, string | undefined> {
  return Object.fromEntries(
    product.options.map((option, index) => [
      option.title,
      variant.options[index]?.value,
    ]),
  );
}

function formattedKes(amount: number) {
  return `KES ${amount.toLocaleString("en-KE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

test.describe("Phase 2 mobile and desktop checkout", () => {
  test("order confirmation displays a loaded product image", async ({
    page,
    request,
  }, testInfo) => {
    const orderId =
      process.env.E2E_CONFIRMED_ORDER_ID ?? (await createConfirmedOrder(request));

    await page.goto(`${storefrontUrl}/ke/order/${orderId}/confirmed`);
    await expect(page.getByTestId("order-complete-container")).toBeVisible();
    await expect(page.getByTestId("order-complete-container")).not.toContainText(
      "We have sent the order confirmation details to",
    );
    await expectImageLoaded(
      page.getByTestId("products-table").locator("img").first(),
    );

    if (testInfo.project.name === "mobile") {
      const contact = await page
        .getByTestId("shipping-contact-summary")
        .boundingBox();
      const method = await page
        .getByTestId("shipping-method-summary")
        .boundingBox();

      if (!contact || !method) {
        throw new Error("Order delivery summary is missing its layout bounds.");
      }

      expect(contact.y + contact.height).toBeLessThanOrEqual(method.y + 1);
    }
  });

  test("an out-of-stock bra variant cannot be selected", async ({
    page,
    request,
  }) => {
    const regionId = await getRegionId(request);
    const bra = await getProduct(
      request,
      "cloud-wireless-tshirt-bra",
      regionId,
    );
    const outOfStock = bra.variants.find(
      (variant) => variant.sku === "BRA-CLD-BLK-32B",
    );
    if (!outOfStock) {
      throw new Error("The Store API does not expose BRA-CLD-BLK-32B.");
    }
    expect(outOfStock.inventory_quantity).toBe(0);

    await page.goto(`${storefrontUrl}/ke/products/${bra.handle}`);
    const unavailableOptions = optionValuesForVariant(bra, outOfStock);
    const color = unavailableOptions.Color;
    const band = unavailableOptions.Band;
    if (!color || !band) {
      throw new Error("The out-of-stock bra variant has incomplete options.");
    }
    await chooseOption(page, color);

    const unavailableBand = page.getByRole("radio", {
      name: `${band}, unavailable`,
      exact: true,
    });
    await expect(unavailableBand).toBeDisabled();
    await expect(page.getByTestId("add-product-button")).toBeDisabled();
  });

  test("a Store API-priced cart persists and respects the Paystack URL gate", async ({
    page,
    request,
  }, testInfo) => {
    testInfo.setTimeout(120_000);
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const imageAndFontWarnings: string[] = [];
    const localHttpFailures: string[] = [];
    let stage = "test setup";
    page.on("console", (message) => {
      if (new URL(page.url()).origin !== new URL(storefrontUrl).origin) {
        return;
      }
      if (message.type() === "error") {
        consoleErrors.push(message.text());
      }
      if (
        message.type() === "warning" &&
        /image|font|preload/i.test(message.text())
      ) {
        imageAndFontWarnings.push(`${stage} ${message.text()}`);
      }
    });
    page.on("pageerror", (error) => {
      const currentUrl = new URL(page.url());
      if (currentUrl.origin === new URL(storefrontUrl).origin) {
        pageErrors.push(`${stage} ${currentUrl.pathname}: ${error.message}`);
      }
    });
    page.on("response", (response) => {
      const responseUrl = new URL(response.url());
      if (
        responseUrl.origin === new URL(storefrontUrl).origin &&
        response.status() >= 400
      ) {
        localHttpFailures.push(
          `${stage} ${response.status()} ${response.url()}`,
        );
      }
    });
    const regionId = await getRegionId(request);
    const bra = await getProduct(
      request,
      "cloud-wireless-tshirt-bra",
      regionId,
    );
    const braVariant = bra.variants.find(
      (variant) => variant.inventory_quantity > 0,
    );
    if (!braVariant?.calculated_price) {
      throw new Error("The Store API did not return an in-stock bra price.");
    }

    stage = "loading catalog";
    await page.goto(`${storefrontUrl}/ke/store`);
    if (testInfo.project.name === "mobile") {
      const bottomPadding = await page
        .locator(".dock-content")
        .evaluate((element) => getComputedStyle(element).paddingBottom);
      expect(Number.parseFloat(bottomPadding)).toBe(80);
    }
    await expectImageLoaded(page.locator('a[aria-label^="View "] img').first());

    stage = "loading bra PDP";
    await page.goto(`${storefrontUrl}/ke/products/${bra.handle}`);
    await expectImageLoaded(
      page.locator('[aria-label="Product images"] img').first(),
    );
    stage = "selecting bra variant";
    for (const value of Object.values(
      optionValuesForVariant(bra, braVariant),
    )) {
      if (value) {
        await chooseOption(page, value);
      }
    }
    const selectedOptionValues = Object.values(
      optionValuesForVariant(bra, braVariant),
    ).filter((value): value is string => Boolean(value));
    await expect
      .poll(() => new URL(page.url()).searchParams.get("v_id"))
      .toBe(braVariant.id);

    const currentPrice = braVariant.calculated_price.calculated_amount;
    await expect(page.locator("body")).toContainText(
      formattedKes(currentPrice),
    );
    if (braVariant.calculated_price.original_amount) {
      await expect(page.locator("body")).toContainText(
        formattedKes(braVariant.calculated_price.original_amount),
      );
    }

    stage = "reloading selected bra PDP";
    await page.reload();
    for (const value of selectedOptionValues) {
      await expect(
        page.getByRole("radio", { name: value, exact: true }),
      ).toBeChecked();
    }
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);

    const addButton = page.getByTestId("add-product-button");
    await expect(addButton).toBeEnabled();
    stage = "adding bra";
    await addButton.click();
    await expect(addButton).toHaveText("Add to bag", { timeout: 30_000 });

    const cartId = await getCartId(page);
    await page.goto(`${storefrontUrl}/ke/cart`);
    stage = "reloading persisted cart";
    await page.reload();
    await expect(page.locator("body")).toContainText(bra.title);
    await expectImageLoaded(
      page
        .locator(
          '[data-testid="product-row"] img:visible, [data-testid="cart-item"] img:visible',
        )
        .first(),
    );
    const persistedCart = await getCart(request, cartId);
    expect(
      persistedCart.items.some((item) => item.variant_id === braVariant.id),
    ).toBe(true);

    const panties = await getProduct(
      request,
      "seamless-everyday-panties",
      regionId,
    );
    const pantiesVariant = panties.variants.find(
      (variant) => variant.inventory_quantity >= 3,
    );
    if (!pantiesVariant) {
      throw new Error("The Store API has no panties variant with three units.");
    }

    stage = "loading panties PDP";
    await page.goto(`${storefrontUrl}/ke/products/${panties.handle}`);
    stage = "selecting panties variant";
    for (const value of Object.values(
      optionValuesForVariant(panties, pantiesVariant),
    )) {
      if (value) {
        await chooseOption(page, value);
      }
    }
    const pantiesAddButton = page.getByTestId("add-product-button");
    stage = "adding panties";
    await pantiesAddButton.click();
    await expect(pantiesAddButton).toHaveText("Add to bag", {
      timeout: 30_000,
    });
    await expect
      .poll(
        async () =>
          (await getCart(request, cartId)).items.some(
            (item) => item.variant_id === pantiesVariant.id,
          ),
        { timeout: 30_000 },
      )
      .toBe(true);

    stage = "opening cart";
    await page.goto(`${storefrontUrl}/ke/cart`);
    if (testInfo.project.name === "mobile") {
      await page
        .getByRole("dialog", { name: "Your bag" })
        .waitFor({ state: "visible", timeout: 30_000 });
    }
    const pantiesLine =
      testInfo.project.name === "mobile"
        ? page
            .getByRole("dialog", { name: "Your bag" })
            .getByTestId("cart-item")
            .filter({ hasText: panties.title })
        : page.getByTestId("product-row").filter({ hasText: panties.title });
    await expect(pantiesLine).toBeVisible({ timeout: 30_000 });
    const increaseQuantity = pantiesLine.getByRole("button", {
      name: "Increase quantity",
    });
    const quantity = pantiesLine
      .getByRole("group", { name: "Quantity" })
      .locator('[aria-live="polite"]');
    await increaseQuantity.click();
    await expect(quantity).toHaveText("2", { timeout: 30_000 });
    await expect
      .poll(
        async () => {
          const cart = await getCart(request, cartId);
          return cart.items.find(
            (item) => item.variant_id === pantiesVariant.id,
          )?.quantity;
        },
        { timeout: 30_000 },
      )
      .toBe(2);
    await increaseQuantity.click();
    await expect(quantity).toHaveText("3", { timeout: 30_000 });

    await expect
      .poll(
        async () => {
          const cart = await getCart(request, cartId);
          return cart.items.find(
            (item) => item.variant_id === pantiesVariant.id,
          )?.quantity;
        },
        { timeout: 30_000 },
      )
      .toBe(3);

    const cartPageScreenshot = testInfo.outputPath("cart.png");
    await page.screenshot({ path: cartPageScreenshot, fullPage: false });

    stage = "opening checkout";
    await page.goto(`${storefrontUrl}/ke/checkout?step=address`);
    const email = `phase2-${testInfo.project.name}@example.com`;
    await page.getByTestId("shipping-first-name-input").fill("Automation");
    await page.getByTestId("shipping-last-name-input").fill("Test");
    await page
      .getByTestId("shipping-address-input")
      .fill("E2E delivery address");
    await page.getByTestId("shipping-postal-code-input").fill("00100");
    const shippingAreas = await getShippingAreas(request);
    const shippingArea =
      shippingAreas.find((area) => area.city === "Kilimani") ??
      shippingAreas[0];
    await page
      .getByTestId("shipping-city-select")
      .selectOption(shippingArea.city);
    await page.getByTestId("shipping-email-input").fill(email);
    await page.getByTestId("shipping-phone-input").fill("+254700000000");
    await expect(
      page.locator('input[name="discreet_packaging"]'),
    ).toBeChecked();
    await page.screenshot({
      path: testInfo.outputPath("checkout.png"),
      fullPage: false,
    });
    await page.getByTestId("submit-address-button").click();
    await expect(page).toHaveURL(/step=delivery/, { timeout: 30_000 });
    await expect(page.getByTestId("shipping-contact-summary")).toBeVisible({
      timeout: 30_000,
    });
    if (testInfo.project.name === "mobile") {
      const contact = page.getByTestId("shipping-contact-summary");
      const billing = page.getByTestId("billing-address-summary");
      const emailSummary = contact.getByText(email, { exact: true });
      const [contactBounds, billingBounds, emailBounds] = await Promise.all([
        contact.boundingBox(),
        billing.boundingBox(),
        emailSummary.boundingBox(),
      ]);

      if (!contactBounds || !billingBounds || !emailBounds) {
        throw new Error("Checkout contact summary is missing its layout bounds.");
      }

      expect(contactBounds.y + contactBounds.height).toBeLessThanOrEqual(
        billingBounds.y + 1,
      );
      expect(emailBounds.x + emailBounds.width).toBeLessThanOrEqual(
        contactBounds.x + contactBounds.width + 1,
      );
    }

    const deliveryOption = page.getByTestId("delivery-option-radio").first();
    await expect(deliveryOption).toBeVisible({ timeout: 30_000 });
    await expect(deliveryOption).toBeEnabled({ timeout: 30_000 });
    await deliveryOption.click();
    stage = "saving delivery method";
    await page.getByTestId("submit-delivery-option-button").click();
    await expect(page).toHaveURL(/step=payment/, { timeout: 30_000 });
    await expect(
      page.getByText("Paystack card", { exact: true }),
    ).toBeVisible();

    const checkoutCart = await getCart(request, cartId);
    expect(
      checkoutCart.promotions?.some(
        (promotion) => promotion.code === "PANTY3PACK",
      ),
    ).toBe(true);
    await expect(page.locator("body")).toContainText("PANTY3PACK");
    await expect
      .poll(async () =>
        Number(await page.getByTestId("cart-total").getAttribute("data-value")),
      )
      .toBe(checkoutCart.total);
    expect(checkoutCart.currency_code.toLowerCase()).toBe("kes");

    await page.screenshot({
      path: testInfo.outputPath("checkout-payment.png"),
      fullPage: false,
    });

    const uniqueLocalHttpFailures = [...new Set(localHttpFailures)];
    if (
      consoleErrors.length ||
      pageErrors.length ||
      imageAndFontWarnings.length ||
      uniqueLocalHttpFailures.length
    ) {
      console.log(
        "Browser diagnostics:",
        JSON.stringify(
          {
            consoleErrors,
            pageErrors,
            imageAndFontWarnings,
            localHttpFailures: uniqueLocalHttpFailures,
          },
          null,
          2,
        ),
      );
    }

    expect(uniqueLocalHttpFailures).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
    expect(imageAndFontWarnings).toEqual([]);

    stage = "initializing Paystack";
    await page.getByText("Paystack card", { exact: true }).click();
    await page.getByTestId("submit-payment-button").click();
    const storefrontHostname = new URL(storefrontUrl).hostname
    if (
      ["localhost", "127.0.0.1", "::1"].includes(storefrontHostname)
    ) {
      await expect(
        page.getByTestId("payment-method-error-message"),
      ).toContainText("Secure checkout is unavailable for this storefront URL.")
      await expect(page).toHaveURL(/step=payment/)
      const blockedCart = await getCart(request, cartId)
      expect(
        blockedCart.payment_collection?.payment_sessions ?? [],
      ).toHaveLength(0)
      return
    }

    await expect(page.getByTestId("submit-order-button")).toBeVisible();

    const initializedCart = await getCart(request, cartId);
    const paystackSession =
      initializedCart.payment_collection?.payment_sessions?.find(
        (session) => session.provider_id === "pp_luxe-paystack_paystack",
      );
    if (!paystackSession?.data) {
      throw new Error("The Store API did not return the Paystack session.");
    }

    expect(paystackSession.data.reference).toEqual(expect.any(String));
    expect(paystackSession.data.amount_subunits).toBe(
      Math.round(initializedCart.total * 100),
    );
    expect(paystackSession.data.currency_code).toBe("KES");
    const authorizationUrl = new URL(
      String(paystackSession.data.authorization_url),
    );
    expect(authorizationUrl.hostname).toBe("checkout.paystack.com");

    await page.getByTestId("submit-order-button").click();

    stage = "opening hosted Paystack checkout";
    await expect(page).toHaveURL(authorizationUrl.href);
  });
});

test.describe("Phase 5 Admin order detail", () => {
  test("shows persisted discreet packaging and selected shipping method", async ({
    page,
    request,
  }) => {
    const email = process.env.LOCAL_OWNER_EMAIL;
    const password = process.env.LOCAL_OWNER_PASSWORD;
    if (!email || !password) {
      throw new Error("Local owner credentials are required for Admin E2E.");
    }

    const orderId = await createConfirmedOrder(request);
    await page.goto(`${backendUrl}/app/login`);
    await page.getByRole("textbox", { name: "Email" }).fill(email);
    await page.getByPlaceholder("Password").fill(password);
    await page.getByRole("button", { name: "Continue with Email" }).click();
    await expect(page).not.toHaveURL(/\/app\/login(?:[/?#]|$)/, {
      timeout: 30_000,
    });
    await expect(
      page.getByRole("heading", { name: "Welcome to Medusa" }),
    ).toHaveCount(0);

    await page.goto(`${backendUrl}/app/orders/${orderId}`);
    const widgetHeading = page.getByRole("heading", {
      name: "Packing and delivery",
    });
    await expect(widgetHeading).toBeVisible({ timeout: 30_000 });
    const widget = page.getByTestId("order-fulfillment-summary");
    await expect(widget).toContainText("Discreet packaging:");
    await expect(widget).toContainText("Yes");
    await expect(widget).toContainText("Shipping method:");
    await expect(widget).toContainText("Nairobi Doorstep Rider (Standard)");
  });

  test("updates shipment milestones in Admin and customer order details", async ({
    page,
    request,
  }) => {
    const ownerEmail = process.env.LOCAL_OWNER_EMAIL;
    const ownerPassword = process.env.LOCAL_OWNER_PASSWORD;
    if (!ownerEmail || !ownerPassword) {
      throw new Error("Local owner credentials are required for Admin E2E.");
    }

    const customer = await createE2ECustomer(request);
    const orderId = await createConfirmedOrder(request, customer);

    await page.goto(`${backendUrl}/app/login`);
    await page.getByRole("textbox", { name: "Email" }).fill(ownerEmail);
    await page.getByPlaceholder("Password").fill(ownerPassword);
    await page.getByRole("button", { name: "Continue with Email" }).click();
    await expect(page).not.toHaveURL(/\/app\/login(?:[/?#]|$)/, {
      timeout: 30_000,
    });

    const orderResponse = await request.get(`${backendUrl}/admin/orders/${orderId}`, {
      headers: {
        authorization: `Bearer ${await getAdminToken(
          request,
          ownerEmail,
          ownerPassword,
        )}`,
      },
    });
    const orderBody = await responseBody(orderResponse);
    const displayId = (orderBody.order as { display_id?: number }).display_id;
    if (typeof displayId !== "number") {
      throw new Error("The Admin API did not return the tracking order number.");
    }

    await page.goto(`${backendUrl}/app/shipments`);
    await expect(page.getByRole("heading", { name: "Shipments" })).toBeVisible();
    await page.getByRole("combobox").first().click();
    await page.getByRole("option", { name: new RegExp(`Order #${displayId}`) }).click();
    await page.getByRole("combobox").nth(1).click();
    await page.getByRole("option", { name: "accepted" }).click();
    await page.getByRole("button", { name: "Save shipment" }).click();
    await expect(page.getByText("accepted", { exact: true })).toBeVisible();

    await page.getByRole("combobox").nth(1).click();
    await page.getByRole("option", { name: "packing" }).click();
    await page.getByRole("button", { name: "Save shipment" }).click();
    await expect(
      page
        .locator('section[aria-label="Shipment history"] p.font-medium')
        .filter({ hasText: "packing" })
        .first(),
    ).toBeVisible();

    await setCustomerCookie(page, customer.token);
    await page.goto(`${storefrontUrl}/ke/account/orders/details/${orderId}`);
    await expect(page.getByTestId("order-tracking")).toContainText("packing", {
      timeout: 30_000,
    });
    await expect(page.getByTestId("order-returns")).toContainText(
      "Return requests are available within 14 days of confirmed delivery.",
    );
  });
});
