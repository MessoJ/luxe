/// <reference types="jest" />

import { createHmac } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import type { MedusaContainer } from "@medusajs/framework";
import {
  ContainerRegistrationKeys,
  generateJwtToken,
  MedusaError,
  Modules,
  ProductStatus,
} from "@medusajs/framework/utils";
import {
  addShippingMethodToCartWorkflow,
  addToCartWorkflow,
  batchLinksWorkflow,
  createCartWorkflow,
  createLocationFulfillmentSetWorkflow,
  createPaymentCollectionForCartWorkflow,
  createPaymentSessionsWorkflow,
  createProductsWorkflow,
  createServiceZonesWorkflow,
  createShippingOptionsWorkflow,
  createShippingProfilesWorkflow,
  createStockLocationsWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
  updateCartWorkflow,
  updateRegionsWorkflow,
} from "@medusajs/medusa/core-flows";
import {
  getLuxeShippingOptionData,
  LUXE_SHIPPING_METHODS,
} from "../../src/data/luxe-shipping";
import initialDataSeed from "../../src/migration-scripts/initial-data-seed";

const providerId = "pp_luxe-paystack_paystack";
const webhookPath = "/hooks/payment/luxe-paystack_paystack";
const paymentTestEmail = "paystack-webhook@test.local";
const originalFetch = globalThis.fetch;
const rootEnvPath = resolve(__dirname, "../../../../.env");

if (existsSync(rootEnvPath)) {
  process.loadEnvFile(rootEnvPath);
}

const getPaystackSecretKey = () => {
  const configuredSecret = process.env.PAYSTACK_SECRET_KEY;
  if (configuredSecret) {
    return configuredSecret;
  }

  if (!existsSync(rootEnvPath)) {
    return "";
  }

  const line = readFileSync(rootEnvPath, "utf8")
    .split(/\r?\n/)
    .find((entry) => entry.startsWith("PAYSTACK_SECRET_KEY="));
  return (
    line
      ?.slice("PAYSTACK_SECRET_KEY=".length)
      .trim()
      .replace(/^["']|["']$/g, "") ?? ""
  );
};

type PaystackInitialization = {
  reference: string;
  amount: number;
  currency: string;
};

type PaystackRefundRequest = {
  transaction: string;
  amount: number;
  reference: string;
};

type PaystackRefund = {
  id: number;
  reference: string;
  amount: number;
  currency: string;
  status: string;
  transaction: { reference: string };
};

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let container: MedusaContainer;
    let adminHeaders: Record<string, string>;
    let regionId: string;
    let salesChannelId: string;
    let shippingOptionId: string;
    let variantId: string;
    let stockLocationId: string;
    let secretKey: string;
    const initialized = new Map<string, PaystackInitialization>();
    const mismatchedVerifications = new Set<string>();
    const refundFailures = new Set<string>();
    const refundRequests: PaystackRefundRequest[] = [];
    const refunds = new Map<string, PaystackRefund>();

    beforeAll(async () => {
      container = getContainer() as MedusaContainer;
      await initialDataSeed({ container });

      secretKey = getPaystackSecretKey();
      if (!secretKey.startsWith("sk_test_")) {
        throw new Error(
          "PAYSTACK_SECRET_KEY must be configured with a Paystack test key for integration tests.",
        );
      }

      globalThis.fetch = (async (input, init) => {
        const requestUrl =
          input instanceof Request
            ? input.url
            : input instanceof URL
              ? input.href
              : input;
        const url = new URL(requestUrl);

        if (url.hostname !== "api.paystack.co") {
          return originalFetch(input, init);
        }

        if (url.pathname === "/transaction/initialize") {
          const requestBody = JSON.parse(String(init?.body)) as {
            reference: string;
            amount: number;
            currency: string;
          };
          initialized.set(requestBody.reference, requestBody);
          return new Response(
            JSON.stringify({
              status: true,
              data: {
                authorization_url: "https://checkout.paystack.com/test",
                reference: requestBody.reference,
              },
            }),
            { status: 200 },
          );
        }

        if (url.pathname === "/refund" && init?.method === "POST") {
          const refundRequest = JSON.parse(
            String(init.body),
          ) as PaystackRefundRequest;
          refundRequests.push(refundRequest);

          if (refundFailures.has(refundRequest.transaction)) {
            return new Response(
              JSON.stringify({
                status: false,
                message: "Refund gateway unavailable",
              }),
              { status: 503 },
            );
          }

          const existingRefund = refunds.get(refundRequest.reference);
          if (existingRefund) {
            return new Response(
              JSON.stringify({
                status: false,
                message: `A refund with reference ${refundRequest.reference} already exists`,
              }),
              { status: 409 },
            );
          }

          const refund: PaystackRefund = {
            id: refunds.size + 1,
            reference: refundRequest.reference,
            amount: refundRequest.amount,
            currency: "KES",
            status: "pending",
            transaction: { reference: refundRequest.transaction },
          };
          refunds.set(refund.reference, refund);
          return new Response(JSON.stringify({ status: true, data: refund }), {
            status: 200,
          });
        }

        if (url.pathname === "/refund" && init?.method === "GET") {
          const reference = url.searchParams.get("reference");
          const refund = reference ? refunds.get(reference) : undefined;
          return new Response(
            JSON.stringify({
              status: true,
              data: refund ? [refund] : [],
            }),
            { status: 200 },
          );
        }

        const reference = decodeURIComponent(
          url.pathname.split("/").at(-1) ?? "",
        );
        const transaction = initialized.get(reference);
        if (!transaction) {
          return new Response(
            JSON.stringify({ status: false, message: "Unknown reference" }),
            { status: 404 },
          );
        }

        return new Response(
          JSON.stringify({
            status: true,
            data: {
              reference,
              amount:
                transaction.amount +
                (mismatchedVerifications.has(reference) ? 100 : 0),
              currency: transaction.currency,
              status: "success",
            },
          }),
          { status: 200 },
        );
      }) as typeof fetch;

      const query = container.resolve(ContainerRegistrationKeys.QUERY);
      const [{ data: regions }, { data: salesChannels }] = await Promise.all([
        query.graph({
          entity: "region",
          fields: ["id", "name", "currency_code"],
        }),
        query.graph({
          entity: "sales_channel",
          fields: ["id", "name"],
        }),
      ]);
      const region = regions.find(
        (candidate) =>
          candidate.name === "Kenya" && candidate.currency_code === "kes",
      );
      const salesChannel = salesChannels.find(
        (candidate) => candidate.name === "Default Sales Channel",
      );
      if (!region || !salesChannel) {
        throw new MedusaError(
          MedusaError.Types.UNEXPECTED_STATE,
          "The Paystack integration test requires the seeded Kenya region and default sales channel.",
        );
      }
      regionId = region.id;
      salesChannelId = salesChannel.id;

      await updateRegionsWorkflow(container).run({
        input: {
          selector: { id: regionId },
          update: { payment_providers: [providerId] },
        },
      });

      const {
        result: [shippingProfile],
      } = await createShippingProfilesWorkflow(container).run({
        input: {
          data: [{ name: "Paystack webhook integration", type: "default" }],
        },
      });
      const {
        result: [stockLocation],
      } = await createStockLocationsWorkflow(container).run({
        input: {
          locations: [
            {
              name: "Paystack webhook integration",
              address: {
                address_1: "Integration test",
                city: "Nairobi",
                country_code: "ke",
              },
            },
          ],
        },
      });
      stockLocationId = stockLocation.id;
      await linkSalesChannelsToStockLocationWorkflow(container).run({
        input: { id: stockLocation.id, add: [salesChannelId] },
      });
      await batchLinksWorkflow(container).run({
        input: {
          create: [
            {
              [Modules.STOCK_LOCATION]: {
                stock_location_id: stockLocation.id,
              },
              [Modules.FULFILLMENT]: {
                fulfillment_provider_id: "luxe-manual_manual",
              },
            },
          ],
          delete: [],
        },
      });
      await createLocationFulfillmentSetWorkflow(container).run({
        input: {
          location_id: stockLocation.id,
          fulfillment_set_data: {
            name: "Paystack webhook integration",
            type: "shipping",
          },
        },
      });
      const { data: locations } = await query.graph({
        entity: "stock_location",
        fields: ["fulfillment_sets.id"],
        filters: { id: stockLocation.id },
      });
      const fulfillmentSetId = locations[0]?.fulfillment_sets?.[0]?.id;
      if (!fulfillmentSetId) {
        throw new MedusaError(
          MedusaError.Types.UNEXPECTED_STATE,
          "The Paystack integration fulfillment set was not created.",
        );
      }
      const {
        result: [serviceZone],
      } = await createServiceZonesWorkflow(container).run({
        input: {
          data: [
            {
              name: "Paystack webhook integration",
              fulfillment_set_id: fulfillmentSetId,
              geo_zones: [
                {
                  type: "city",
                  country_code: "ke",
                  province_code: "ke-30",
                  city: "Kilimani",
                },
              ],
            },
          ],
        },
      });
      const testShippingMethod = LUXE_SHIPPING_METHODS.find(
        (method) => method.zoneCode === "KE-NBO-CENTRAL",
      );
      if (!testShippingMethod) {
        throw new MedusaError(
          MedusaError.Types.UNEXPECTED_STATE,
          "The Paystack integration test has no Nairobi shipping method.",
        );
      }
      const {
        result: [shippingOption],
      } = await createShippingOptionsWorkflow(container).run({
        input: [
          {
            name: "Paystack webhook integration",
            service_zone_id: serviceZone.id,
            shipping_profile_id: shippingProfile.id,
            provider_id: "luxe-manual_manual",
            type: {
              label: "Integration delivery",
              code: "paystack-webhook-integration",
            },
            price_type: "flat",
            prices: [{ amount: 0, currency_code: "kes" }],
            data: getLuxeShippingOptionData(testShippingMethod),
          },
        ],
      });
      shippingOptionId = shippingOption.id;

      const {
        result: [product],
      } = await createProductsWorkflow(container).run({
        input: {
          products: [
            {
              title: "Paystack webhook integration product",
              handle: "paystack-webhook-integration",
              status: ProductStatus.PUBLISHED,
              shipping_profile_id: shippingProfile.id,
              sales_channels: [{ id: salesChannelId }],
              options: [{ title: "Size", values: ["M"] }],
              variants: [
                {
                  title: "Medium",
                  sku: "PAYSTACK-WEBHOOK-M",
                  options: { Size: "M" },
                  manage_inventory: false,
                  prices: [{ amount: 1200, currency_code: "kes" }],
                },
              ],
            },
          ],
        },
      });
      const variant = product.variants[0];
      if (!variant) {
        throw new MedusaError(
          MedusaError.Types.UNEXPECTED_STATE,
          "The Paystack integration product has no variant.",
        );
      }
      variantId = variant.id;

      const jwtSecret = process.env.JWT_SECRET;
      if (!jwtSecret) {
        throw new Error("JWT_SECRET is required for the Admin API assertion.");
      }
      const users = container.resolve(Modules.USER);
      const auth = container.resolve(Modules.AUTH);
      const adminUser = await users.createUsers({
        email: "paystack-webhook-admin@test.local",
      });
      const authIdentity = await auth.createAuthIdentities({
        provider_identities: [
          {
            provider: "emailpass",
            entity_id: "paystack-webhook-admin@test.local",
            provider_metadata: { password: "local-test-password" },
          },
        ],
        app_metadata: { user_id: adminUser.id },
      });
      adminHeaders = {
        authorization: `Bearer ${generateJwtToken(
          {
            actor_id: adminUser.id,
            actor_type: "user",
            auth_identity_id: authIdentity.id,
          },
          { secret: jwtSecret, expiresIn: "1d" },
        )}`,
      };
    });

    afterAll(() => {
      globalThis.fetch = originalFetch;
    });

    const createPaymentCart = async (email: string) => {
      const { result: cart } = await createCartWorkflow(container).run({
        input: { region_id: regionId, sales_channel_id: salesChannelId },
      });
      await addToCartWorkflow(container).run({
        input: {
          cart_id: cart.id,
          items: [{ variant_id: variantId, quantity: 1 }],
        },
      });
      await updateCartWorkflow(container).run({
        input: {
          id: cart.id,
          region_id: regionId,
          email,
          shipping_address: {
            first_name: "Test",
            last_name: "Customer",
            address_1: "Integration test",
            city: "Kilimani",
            country_code: "ke",
            province: "ke-30",
            postal_code: "00100",
            phone: "+254700000000",
          },
          metadata: { discreet_packaging: true },
        },
      });
      await addShippingMethodToCartWorkflow(container).run({
        input: {
          cart_id: cart.id,
          options: [{ id: shippingOptionId }],
        },
      });
      const { result: paymentCollection } =
        await createPaymentCollectionForCartWorkflow(container).run({
          input: { cart_id: cart.id },
        });
      const { result: paymentSession } = await createPaymentSessionsWorkflow(
        container,
      ).run({
        input: {
          payment_collection_id: paymentCollection.id,
          provider_id: providerId,
          data: {
            cart_id: cart.id,
            email,
            callback_url: "http://localhost:8000/api/paystack-return",
          },
        },
      });

      return { cartId: cart.id, paymentSession };
    };

    const signedEvent = (
      paymentSession: {
        id: string;
        data: Record<string, unknown>;
      },
      eventName = "charge.success",
      overrides: Record<string, unknown> = {},
    ) => {
      const data = {
        reference: paymentSession.data.reference,
        amount: paymentSession.data.amount_subunits,
        currency: paymentSession.data.currency_code,
        status: eventName === "charge.success" ? "success" : "failed",
        metadata: {
          provider: "luxe-paystack",
          session_id: paymentSession.id,
          amount_subunits: paymentSession.data.amount_subunits,
          currency_code: paymentSession.data.currency_code,
        },
        ...overrides,
      };
      const event = { event: eventName, data };
      const rawBody = JSON.stringify(event);
      return {
        event,
        signature: createHmac("sha512", secretKey)
          .update(rawBody)
          .digest("hex"),
      };
    };

    const postWebhook = async (event: unknown, signature: string) => {
      try {
        return await api.post(webhookPath, event, {
          headers: {
            "content-type": "application/json",
            "x-paystack-signature": signature,
          },
        });
      } catch (error) {
        if (
          typeof error === "object" &&
          error !== null &&
          "response" in error &&
          typeof error.response === "object" &&
          error.response !== null &&
          "status" in error.response &&
          typeof error.response.status === "number"
        ) {
          return error.response as { status: number; data: unknown };
        }
        throw error;
      }
    };

    const postAdmin = async (path: string, body: unknown = {}) => {
      try {
        return await api.post(path, body, { headers: adminHeaders });
      } catch (error) {
        if (
          typeof error === "object" &&
          error !== null &&
          "response" in error &&
          typeof error.response === "object" &&
          error.response !== null &&
          "status" in error.response &&
          typeof error.response.status === "number"
        ) {
          return error.response as { status: number; data: unknown };
        }
        throw error;
      }
    };

    const queryCart = async (cartId: string) => {
      const query = container.resolve(ContainerRegistrationKeys.QUERY);
      const { data: carts } = await query.graph({
        entity: "cart",
        fields: ["id", "completed_at", "total", "items.id"],
        filters: { id: cartId },
      });
      return carts[0];
    };

    const getOrdersForCart = async (cartId: string) => {
      const query = container.resolve(ContainerRegistrationKeys.QUERY);
      const { data: links } = await query.graph({
        entity: "order_cart",
        fields: ["order_id"],
        filters: { cart_id: cartId },
      });
      return links;
    };

    const waitForOrder = async (cartId: string) => {
      let orders = await getOrdersForCart(cartId);
      for (let attempt = 0; attempt < 30 && orders.length === 0; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        orders = await getOrdersForCart(cartId);
      }
      return orders;
    };

    const createCapturedOrder = async (email: string) => {
      const { cartId, paymentSession } = await createPaymentCart(email);
      const successfulEvent = signedEvent(paymentSession);
      const response = await postWebhook(
        successfulEvent.event,
        successfulEvent.signature,
      );
      expect(response.status).toBe(200);
      const orders = await waitForOrder(cartId);
      expect(orders).toHaveLength(1);
      return {
        cartId,
        orderId: orders[0].order_id,
        paymentSession,
      };
    };

    const queryOrderPayment = async (orderId: string) => {
      const query = container.resolve(ContainerRegistrationKeys.QUERY);
      const { data: orders } = await query.graph({
        entity: "order",
        fields: [
          "id",
          "status",
          "canceled_at",
          "items.id",
          "fulfillments.id",
          "payment_collections.payments.id",
          "payment_collections.payments.data",
          "payment_collections.payments.refunds.id",
          "payment_collections.payments.refunds.amount",
          "payment_collections.payments.refunds.status",
        ],
        filters: { id: orderId },
      });
      return orders[0];
    };

    it("reconciles a pending Paystack session through the Admin workflow", async () => {
      const { paymentSession } = await createPaymentCart(
        "paystack-reconcile@test.local",
      )
      const response = await api.post(
        `/admin/luxe-payments/${paymentSession.id}/reconcile`,
        {},
        { headers: adminHeaders },
      )

      expect(response.status).toBe(200)
      expect(response.data.payment_session).toMatchObject({
        id: paymentSession.id,
        provider_id: providerId,
        status: "authorized",
      })
      expect(response.data.payment_id).toBeTruthy()
    })

    it("verifies and processes Paystack webhooks idempotently", async () => {
      const { cartId, paymentSession } =
        await createPaymentCart(paymentTestEmail);
      if (!paymentSession.data?.reference) {
        throw new Error("The Paystack integration session has no reference.");
      }

      const invalidSignatureEvent = signedEvent(paymentSession);
      const invalidSignatureResponse = await postWebhook(
        invalidSignatureEvent.event,
        "0".repeat(128),
      );
      expect(invalidSignatureResponse.status).toBe(401);

      const amountMismatchEvent = signedEvent(
        paymentSession,
        "charge.success",
        {
          amount: Number(paymentSession.data.amount_subunits) + 100,
        },
      );
      const amountMismatchResponse = await postWebhook(
        amountMismatchEvent.event,
        amountMismatchEvent.signature,
      );
      expect(amountMismatchResponse.status).toBe(400);

      const currencyMismatchEvent = signedEvent(
        paymentSession,
        "charge.success",
        {
          currency: "USD",
        },
      );
      const currencyMismatchResponse = await postWebhook(
        currencyMismatchEvent.event,
        currencyMismatchEvent.signature,
      );
      expect(currencyMismatchResponse.status).toBe(400);

      const failedEvent = signedEvent(paymentSession, "charge.failed");
      const failedResponse = await postWebhook(
        failedEvent.event,
        failedEvent.signature,
      );
      expect(failedResponse.status).toBe(200);
      await new Promise((resolve) => setTimeout(resolve, 6000));
      expect(await getOrdersForCart(cartId)).toHaveLength(0);
      const failedCart = await queryCart(cartId);
      expect(failedCart?.completed_at).toBeFalsy();
      expect(failedCart?.items).toHaveLength(1);

      const verifyMismatchCart = await createPaymentCart(
        "paystack-verify-mismatch@test.local",
      );
      const verifyMismatchReference = String(
        verifyMismatchCart.paymentSession.data?.reference,
      );
      mismatchedVerifications.add(verifyMismatchReference);
      const verifyMismatchEvent = signedEvent(
        verifyMismatchCart.paymentSession,
      );
      const verifyMismatchResponse = await postWebhook(
        verifyMismatchEvent.event,
        verifyMismatchEvent.signature,
      );
      expect(verifyMismatchResponse.status).toBe(200);
      await new Promise((resolve) => setTimeout(resolve, 6000));
      expect(await getOrdersForCart(verifyMismatchCart.cartId)).toHaveLength(0);

      const changedCart = await createPaymentCart(
        "paystack-cart-total-mismatch@test.local",
      );
      await addToCartWorkflow(container).run({
        input: {
          cart_id: changedCart.cartId,
          items: [{ variant_id: variantId, quantity: 1 }],
        },
      });
      const changedCartState = await queryCart(changedCart.cartId);
      expect(Number(changedCartState?.total)).toBeGreaterThan(
        Number(changedCart.paymentSession.amount),
      );
      const changedCartEvent = signedEvent(changedCart.paymentSession);
      const changedCartResponse = await postWebhook(
        changedCartEvent.event,
        changedCartEvent.signature,
      );
      expect(changedCartResponse.status).toBe(200);
      await new Promise((resolve) => setTimeout(resolve, 6000));
      expect(await getOrdersForCart(changedCart.cartId)).toHaveLength(0);
      expect(changedCartState?.items).toHaveLength(1);

      const successEvent = signedEvent(paymentSession);
      const successResponse = await postWebhook(
        successEvent.event,
        successEvent.signature,
      );
      expect(successResponse.status).toBe(200);
      const orders = await waitForOrder(cartId);
      expect(orders).toHaveLength(1);

      const paymentModule = container.resolve(Modules.PAYMENT);
      let storedSession = await paymentModule.retrievePaymentSession(
        paymentSession.id,
        { relations: ["payment", "payment.captures"] },
      );
      for (
        let attempt = 0;
        attempt < 30 && !storedSession.payment?.captured_at;
        attempt += 1
      ) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        storedSession = await paymentModule.retrievePaymentSession(
          paymentSession.id,
          { relations: ["payment", "payment.captures"] },
        );
      }
      expect(storedSession.status).toBe("authorized");
      expect(storedSession.payment?.captured_at).toBeTruthy();
      expect(storedSession.payment?.captures).toHaveLength(1);

      const duplicateResponse = await postWebhook(
        successEvent.event,
        successEvent.signature,
      );
      expect(duplicateResponse.status).toBe(200);
      await new Promise((resolve) => setTimeout(resolve, 6000));
      expect(await getOrdersForCart(cartId)).toHaveLength(1);

      const adminOrders = await api.get(
        `/admin/orders?email=${encodeURIComponent(paymentTestEmail)}`,
        { headers: adminHeaders },
      );
      expect(adminOrders.status).toBe(200);
      expect(adminOrders.data.orders).toHaveLength(1);
      expect(adminOrders.data.orders[0].id).toBe(orders[0].order_id);

      const adminOrderDetails = await api.get(
        `/admin/orders/${orders[0].order_id}?fields=id,metadata,shipping_methods.id,shipping_methods.name`,
        { headers: adminHeaders },
      );
      expect(adminOrderDetails.status).toBe(200);
      expect(adminOrderDetails.data.order.metadata).toMatchObject({
        discreet_packaging: true,
      });
      expect(
        adminOrderDetails.data.order.shipping_methods.map(
          (method: { name: string }) => method.name,
        ),
      ).toContain("Paystack webhook integration");
    });

    it("refunds captured payments before cancellation and exposes the refund in Admin", async () => {
      const { orderId } = await createCapturedOrder(
        "paystack-refund-success@test.local",
      );
      const before = await queryOrderPayment(orderId);
      const paymentId = before?.payment_collections?.[0]?.payments?.[0]?.id;
      expect(paymentId).toBeTruthy();

      const refundCountBefore = refundRequests.length;
      const response = await postAdmin(`/admin/orders/${orderId}/cancel`);
      expect(response.status).toBe(200);

      const after = await queryOrderPayment(orderId);
      expect(after?.canceled_at).toBeTruthy();
      expect(
        after?.payment_collections?.[0]?.payments?.[0]?.refunds,
      ).toHaveLength(1);
      expect(refundRequests).toHaveLength(refundCountBefore + 1);
      expect(refundRequests.at(-1)).toMatchObject({
        transaction: String(
          (await queryOrderPayment(orderId))?.payment_collections?.[0]
            ?.payments?.[0]?.data?.reference,
        ),
        amount: 120000,
      });

      const adminOrder = await api.get(
        `/admin/orders/${orderId}?fields=id,status,canceled_at,payment_status`,
        { headers: adminHeaders },
      );
      expect(adminOrder.data.order.status).toBe("canceled");
      expect(adminOrder.data.order.payment_status).toBe("refunded");

      const adminPayment = await api.get(
        `/admin/payments/${paymentId}?fields=id,amount,refunded_amount,refunds.id,refunds.amount,refunds.status`,
        { headers: adminHeaders },
      );
      expect(adminPayment.data.payment.refunds).toHaveLength(1);
      expect(adminPayment.data.payment.refunds[0]).toMatchObject({
        amount: 1200,
        status: "succeeded",
      });

      const repeatedCancel = await postAdmin(`/admin/orders/${orderId}/cancel`);
      expect(repeatedCancel.status).not.toBe(200);
      expect(refundRequests).toHaveLength(refundCountBefore + 1);
    });

    it("blocks cancellation after fulfillment without requesting a refund", async () => {
      const { orderId } = await createCapturedOrder(
        "paystack-refund-fulfilled@test.local",
      );
      const order = await queryOrderPayment(orderId);
      const orderItemId = order?.items?.[0]?.id;
      expect(orderItemId).toBeTruthy();
      const fulfillment = await api.post(
        `/admin/orders/${orderId}/fulfillments`,
        {
          location_id: stockLocationId,
          items: [{ id: orderItemId, quantity: 1 }],
        },
        { headers: adminHeaders },
      );
      expect(fulfillment.status).toBe(200);

      const refundCountBefore = refundRequests.length;
      const response = await postAdmin(`/admin/orders/${orderId}/cancel`);
      expect(response.status).not.toBe(200);
      expect(JSON.stringify(response.data)).toContain(
        "Use the returns process",
      );
      expect(refundRequests).toHaveLength(refundCountBefore);

      const adminOrder = await api.get(
        `/admin/orders/${orderId}?fields=id,status,payment_status`,
        { headers: adminHeaders },
      );
      expect(adminOrder.data.order.status).not.toBe("canceled");
      expect(adminOrder.data.order.payment_status).toBe("captured");
    });

    it("surfaces Paystack refund failures without canceling or refunding the order", async () => {
      const { orderId, paymentSession } = await createCapturedOrder(
        "paystack-refund-failure@test.local",
      );
      const transactionReference = String(paymentSession.data.reference);
      refundFailures.add(transactionReference);

      const response = await postAdmin(`/admin/orders/${orderId}/cancel`);
      expect(response.status).not.toBe(200);
      expect(JSON.stringify(response.data)).toContain(
        "A captured payment refund failed",
      );

      const adminOrder = await api.get(
        `/admin/orders/${orderId}?fields=id,status,payment_status`,
        { headers: adminHeaders },
      );
      expect(adminOrder.data.order.status).not.toBe("canceled");
      expect(adminOrder.data.order.payment_status).toBe("captured");

      const order = await queryOrderPayment(orderId);
      expect(
        order?.payment_collections?.[0]?.payments?.[0]?.refunds,
      ).toHaveLength(0);
      refundFailures.delete(transactionReference);
    });
  },
});

jest.setTimeout(180 * 1000);
