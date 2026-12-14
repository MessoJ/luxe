/// <reference types="jest" />

import { createHmac } from "node:crypto"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import type { MedusaContainer } from "@medusajs/framework"
import {
  ContainerRegistrationKeys,
  generateJwtToken,
  Modules,
} from "@medusajs/framework/utils"
import {
  createApiKeysWorkflow,
  createCustomersWorkflow,
  createOrderWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
} from "@medusajs/medusa/core-flows"
import initialDataSeed from "../../src/migration-scripts/initial-data-seed"
import { LUXE_ORDER_TRACKING_MODULE } from "../../src/modules/luxe-order-tracking/constants"
import type LuxeOrderTrackingModuleService from "../../src/modules/luxe-order-tracking/service"

const webhookSecret = "luxe-tracking-integration-secret"

medusaIntegrationTestRunner({
  env: { PORT: "9012" },
  testSuite: ({ api, getContainer }) => {
    let container: MedusaContainer
    let adminHeaders: Record<string, string>
    let customerHeaders: Record<string, string>
    let otherCustomerHeaders: Record<string, string>
    let storeHeaders: Record<string, string>
    let orderId: string
    let originalWebhookSecret: string | undefined

    beforeAll(async () => {
      container = getContainer() as MedusaContainer
      await initialDataSeed({ container })

      const secret = process.env.JWT_SECRET
      if (!secret) {
        throw new Error("JWT_SECRET must be set for tracking integration tests.")
      }

      const users = container.resolve(Modules.USER)
      const auth = container.resolve(Modules.AUTH)
      const adminEmail = "luxe-tracking-admin@test.local"
      const admin = await users.createUsers({ email: adminEmail })
      const adminIdentity = await auth.createAuthIdentities({
        provider_identities: [
          {
            provider: "emailpass",
            entity_id: adminEmail,
            provider_metadata: { password: "local-test-password" },
          },
        ],
        app_metadata: { user_id: admin.id },
      })
      adminHeaders = {
        authorization: `Bearer ${generateJwtToken(
          {
            actor_id: admin.id,
            actor_type: "user",
            auth_identity_id: adminIdentity.id,
          },
          { secret, expiresIn: "1d" },
        )}`,
      }

      const query = container.resolve(ContainerRegistrationKeys.QUERY)
      const { data: salesChannels } = await query.graph({
        entity: "sales_channel",
        fields: ["id"],
      })
      const salesChannelId = salesChannels[0]?.id
      if (!salesChannelId) {
        throw new Error("A sales channel is required for tracking integration tests.")
      }
      const { result: [apiKey] } = await createApiKeysWorkflow(container).run({
        input: {
          api_keys: [
            {
              title: "Luxe tracking integration",
              type: "publishable",
              created_by: "integration-test",
            },
          ],
        },
      })
      await linkSalesChannelsToApiKeyWorkflow(container).run({
        input: { id: apiKey.id, add: [salesChannelId] },
      })
      if (!apiKey.token) {
        throw new Error("The tracking integration API key has no token.")
      }
      storeHeaders = { "x-publishable-api-key": apiKey.token }

      const customers = await createCustomersWorkflow(container).run({
        input: {
          customersData: [
            { email: "luxe-tracking-customer@test.local" },
            { email: "luxe-tracking-other@test.local" },
          ],
        },
      })
      const [customer, otherCustomer] = customers.result
      if (!customer || !otherCustomer) {
        throw new Error("Tracking integration customers could not be created.")
      }

      const customerIdentity = await auth.createAuthIdentities({
        provider_identities: [
          {
            provider: "emailpass",
            entity_id: customer.email,
            provider_metadata: { password: "local-test-password" },
          },
        ],
        app_metadata: { customer_id: customer.id },
      })
      const otherCustomerIdentity = await auth.createAuthIdentities({
        provider_identities: [
          {
            provider: "emailpass",
            entity_id: otherCustomer.email,
            provider_metadata: { password: "local-test-password" },
          },
        ],
        app_metadata: { customer_id: otherCustomer.id },
      })
      customerHeaders = {
        ...storeHeaders,
        authorization: `Bearer ${generateJwtToken(
          {
            actor_id: customer.id,
            actor_type: "customer",
            auth_identity_id: customerIdentity.id,
          },
          { secret, expiresIn: "1d" },
        )}`,
      }
      otherCustomerHeaders = {
        ...storeHeaders,
        authorization: `Bearer ${generateJwtToken(
          {
            actor_id: otherCustomer.id,
            actor_type: "customer",
            auth_identity_id: otherCustomerIdentity.id,
          },
          { secret, expiresIn: "1d" },
        )}`,
      }

      const { data: regions } = await query.graph({
        entity: "region",
        fields: ["id", "currency_code"],
      })
      const region = regions.find((entry) => entry.currency_code === "kes")
      if (!region) {
        throw new Error("A KES region is required for tracking integration tests.")
      }

      const order = await createOrderWorkflow(container).run({
        input: {
          region_id: region.id,
          customer_id: customer.id,
          email: customer.email,
          currency_code: "kes",
          items: [{ title: "Tracking integration order", quantity: 1, unit_price: 100 }],
        },
      })
      orderId = order.result.id

      originalWebhookSecret = process.env.MTAANI_WEBHOOK_SECRET
      process.env.MTAANI_WEBHOOK_SECRET = webhookSecret
    })

    afterAll(() => {
      if (originalWebhookSecret === undefined) {
        delete process.env.MTAANI_WEBHOOK_SECRET
      } else {
        process.env.MTAANI_WEBHOOK_SECRET = originalWebhookSecret
      }
    })

    it("creates shipment stages, deduplicates courier events, and enforces customer ownership", async () => {
      const created = await api.post(
        `/admin/orders/${orderId}/tracking`,
        { status: "accepted" },
        { headers: adminHeaders },
      )
      expect(created.status).toBe(200)
      expect(created.data.shipment.status).toBe("accepted")

      const ownOrder = await api.get(
        `/store/customers/me/orders/${orderId}/tracking`,
        { headers: customerHeaders },
      )
      expect(ownOrder.status).toBe(200)
      expect(ownOrder.data.shipment.status).toBe("accepted")

      const otherOrder = await api.get(
        `/store/customers/me/orders/${orderId}/tracking`,
        { headers: otherCustomerHeaders, validateStatus: () => true },
      )
      expect(otherOrder.status).toBe(404)

      const event = {
        order_id: orderId,
        event_id: "mtaani-event-001",
        status: "packing",
      }
      const signature = createHmac("sha256", webhookSecret)
        .update(JSON.stringify(event))
        .digest("hex")
      const packed = await api.post("/hooks/courier/mtaani", event, {
        headers: { "x-luxe-signature": signature },
      })
      expect(packed.status).toBe(200)
      expect(packed.data.shipment.status).toBe("packing")
      expect(packed.data.shipment.events.milestones).toHaveLength(2)

      const duplicateEvent = { ...event, status: "dispatched" }
      const duplicateSignature = createHmac("sha256", webhookSecret)
        .update(JSON.stringify(duplicateEvent))
        .digest("hex")
      const duplicate = await api.post(
        "/hooks/courier/mtaani",
        duplicateEvent,
        {
          headers: { "x-luxe-signature": duplicateSignature },
          validateStatus: () => true,
        },
      )
      expect(duplicate.status).toBe(200)
      expect(duplicate.data.shipment.status).toBe("packing")
      expect(duplicate.data.shipment.events.milestones).toHaveLength(2)

      const invalidSignature = await api.post(
        "/hooks/courier/mtaani",
        event,
        {
          headers: { "x-luxe-signature": "invalid" },
          validateStatus: () => true,
        },
      )
      expect(invalidSignature.status).toBe(401)

      const service = container.resolve<LuxeOrderTrackingModuleService>(
        LUXE_ORDER_TRACKING_MODULE,
      )
      const [shipment] = await service.listShipments({ order_id: orderId })
      expect(shipment?.events.milestones).toHaveLength(2)
    })

    it("protects the native return route and refuses customer-controlled receipt or shipping prices", async () => {
      const requestBody = {
        order_id: orderId,
        items: [{ id: "item_test", quantity: 1 }],
        return_shipping: { option_id: "return_option_test" },
      }

      const unauthenticated = await api.post(
        "/store/returns",
        requestBody,
        { headers: storeHeaders, validateStatus: () => true },
      )
      expect(unauthenticated.status).toBe(401)

      const otherCustomer = await api.post(
        "/store/returns",
        requestBody,
        { headers: otherCustomerHeaders, validateStatus: () => true },
      )
      expect(otherCustomer.status).toBe(401)

      const customerSetPrice = await api.post(
        "/store/returns",
        {
          ...requestBody,
          return_shipping: { option_id: "return_option_test", price: 0 },
        },
        { headers: customerHeaders, validateStatus: () => true },
      )
      expect(customerSetPrice.status).toBe(400)

      const customerMarkedReceived = await api.post(
        "/store/returns",
        { ...requestBody, receive_now: true },
        { headers: customerHeaders, validateStatus: () => true },
      )
      expect(customerMarkedReceived.status).toBe(400)
    })
  },
})
