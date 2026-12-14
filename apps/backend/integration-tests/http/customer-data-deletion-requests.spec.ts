/// <reference types="jest" />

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
  linkSalesChannelsToApiKeyWorkflow,
} from "@medusajs/medusa/core-flows"
import initialDataSeed from "../../src/migration-scripts/initial-data-seed"

medusaIntegrationTestRunner({
  env: { PORT: "9014" },
  testSuite: ({ api, getContainer }) => {
    let customerHeaders: Record<string, string>
    let otherCustomerHeaders: Record<string, string>
    let adminHeaders: Record<string, string>
    let customerId: string

    beforeAll(async () => {
      const container = getContainer() as MedusaContainer
      await initialDataSeed({ container })
      const secret = process.env.JWT_SECRET
      if (!secret) {
        throw new Error("JWT_SECRET must be set for data request tests.")
      }

      const users = container.resolve(Modules.USER)
      const auth = container.resolve(Modules.AUTH)
      const adminEmail = "luxe-data-request-admin@test.local"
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
        authorization:
          "Bearer " +
          generateJwtToken(
            {
              actor_id: admin.id,
              actor_type: "user",
              auth_identity_id: adminIdentity.id,
            },
            { secret, expiresIn: "1d" },
          ),
      }

      const query = container.resolve(ContainerRegistrationKeys.QUERY)
      const { data: salesChannels } = await query.graph({
        entity: "sales_channel",
        fields: ["id"],
      })
      const salesChannelId = salesChannels[0]?.id
      if (!salesChannelId) {
        throw new Error("A sales channel is required for data request tests.")
      }
      const { result: [apiKey] } = await createApiKeysWorkflow(container).run({
        input: {
          api_keys: [
            {
              title: "Luxe data request integration",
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
        throw new Error("The data request integration API key has no token.")
      }
      const storeHeaders = { "x-publishable-api-key": apiKey.token }

      const customers = await createCustomersWorkflow(container).run({
        input: {
          customersData: [
            { email: "luxe-data-request-customer@test.local" },
            { email: "luxe-data-request-other@test.local" },
          ],
        },
      })
      const [customer, otherCustomer] = customers.result
      if (!customer || !otherCustomer) {
        throw new Error("Data request integration customers could not be created.")
      }
      customerId = customer.id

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
      const otherIdentity = await auth.createAuthIdentities({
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
        authorization:
          "Bearer " +
          generateJwtToken(
            {
              actor_id: customer.id,
              actor_type: "customer",
              auth_identity_id: customerIdentity.id,
            },
            { secret, expiresIn: "1d" },
          ),
      }
      otherCustomerHeaders = {
        ...storeHeaders,
        authorization:
          "Bearer " +
          generateJwtToken(
            {
              actor_id: otherCustomer.id,
              actor_type: "customer",
              auth_identity_id: otherIdentity.id,
            },
            { secret, expiresIn: "1d" },
          ),
      }
    })

    it("keeps deletion requests customer-owned and reviews them through admin workflows", async () => {
      const first = await api.post(
        "/store/customers/me/data-deletion-requests",
        {},
        { headers: customerHeaders },
      )
      expect(first.status).toBe(201)
      expect(first.data.request.status).toBe("pending")

      const duplicate = await api.post(
        "/store/customers/me/data-deletion-requests",
        {},
        { headers: customerHeaders },
      )
      expect(duplicate.data.request.id).toBe(first.data.request.id)

      const own = await api.get(
        "/store/customers/me/data-deletion-requests",
        { headers: customerHeaders },
      )
      expect(own.data.request.id).toBe(first.data.request.id)

      const other = await api.get(
        "/store/customers/me/data-deletion-requests",
        { headers: otherCustomerHeaders },
      )
      expect(other.data.request).toBeNull()

      const queue = await api.get(
        "/admin/customer-data-deletion-requests",
        { headers: adminHeaders },
      )
      expect(queue.status).toBe(200)
      expect(
        queue.data.requests.some(
          (request: { customer_id: string }) =>
            request.customer_id === customerId,
        ),
      ).toBe(true)

      const skippedReview = await api.post(
        "/admin/customer-data-deletion-requests/" + first.data.request.id,
        {
          status: "completed",
          resolution_note: "This transition must be rejected.",
        },
        { headers: adminHeaders, validateStatus: () => true },
      )
      expect(skippedReview.status).toBeGreaterThanOrEqual(400)

      const reviewed = await api.post(
        "/admin/customer-data-deletion-requests/" + first.data.request.id,
        { status: "in_review", resolution_note: "Assigned for review." },
        { headers: adminHeaders },
      )
      expect(reviewed.data.request.status).toBe("in_review")
      expect(reviewed.data.request.reviewed_by).toBeDefined()

      const completed = await api.post(
        "/admin/customer-data-deletion-requests/" + first.data.request.id,
        {
          status: "completed",
          resolution_note: "Staff recorded the completed account action.",
        },
        { headers: adminHeaders },
      )
      expect(completed.data.request.status).toBe("completed")
      expect(completed.data.request.resolved_at).toBeTruthy()
    })
  },
})
