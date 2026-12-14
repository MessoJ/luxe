/// <reference types="jest" />

import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import {
  generateJwtToken,
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"
import type { MedusaContainer } from "@medusajs/framework"
import {
  createApiKeysWorkflow,
  createCustomersWorkflow,
  createProductsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  removeCustomerAccountWorkflow,
} from "@medusajs/medusa/core-flows"
import {
  LUXE_SEARCH_HISTORY_MODULE,
} from "../../src/modules/luxe-search-history/constants"
import type LuxeSearchHistoryModuleService from "../../src/modules/luxe-search-history/service"
import { SEARCH_HISTORY_RETENTION_MS } from "../../src/modules/luxe-search-history/policy"

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let headers: Record<string, string>
    let storeHeaders: Record<string, string>
    let salesChannelId: string

    beforeAll(async () => {
      const container = getContainer() as MedusaContainer
      const users = container.resolve(Modules.USER)
      const auth = container.resolve(Modules.AUTH)
      const user = await users.createUsers({
        email: "luxe-module-admin@test.local",
      })
      const identity = await auth.createAuthIdentities({
        provider_identities: [
          {
            provider: "emailpass",
            entity_id: "luxe-module-admin@test.local",
            provider_metadata: { password: "local-test-password" },
          },
        ],
        app_metadata: { user_id: user.id },
      })
      const secret = process.env.JWT_SECRET
      if (!secret) {
        throw new Error("JWT_SECRET must be set for Admin API integration tests.")
      }

      headers = {
        authorization: `Bearer ${generateJwtToken(
          {
            actor_id: user.id,
            actor_type: "user",
            auth_identity_id: identity.id,
          },
          { secret, expiresIn: "1d" },
        )}`,
      }

      const { data: salesChannels } = await container
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
          entity: "sales_channel",
          fields: ["id"],
        })
      salesChannelId = salesChannels[0]?.id
      if (!salesChannelId) {
        throw new Error("A sales channel is required for Store API integration tests.")
      }

      const { result: [apiKey] } = await createApiKeysWorkflow(container).run({
        input: {
          api_keys: [
            {
              title: "Luxe search integration",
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
        throw new Error("The integration publishable API key did not include its token.")
      }
      storeHeaders = { "x-publishable-api-key": apiKey.token }
    })

    describe("Storefront Settings API", () => {
      it("updates the free-delivery threshold used by storefront settings and shipping policy", async () => {
        const original = await api.get("/admin/storefront-settings", {
          headers,
        })
        expect(original.status).toBe(200)
        const updatedSettings = {
          ...original.data.settings,
          free_delivery_threshold: {
            ...original.data.settings.free_delivery_threshold,
            amount: 4200,
          },
        }

        const saved = await api.post(
          "/admin/storefront-settings",
          { settings: updatedSettings },
          { headers },
        )
        expect(saved.status).toBe(200)

        const [publicSettings, shippingPolicy] = await Promise.all([
          api.get("/store/storefront-settings", { headers: storeHeaders }),
          api.get("/store/shipping-policy", { headers: storeHeaders }),
        ])
        expect(publicSettings.data.free_delivery_threshold.amount).toBe(4200)
        expect(shippingPolicy.data.free_standard_delivery_threshold_kes).toBe(
          4200,
        )

        const invalid = await api.post(
          "/admin/storefront-settings",
          {
            settings: {
              ...updatedSettings,
              delivery_progress_wording: {
                ...updatedSettings.delivery_progress_wording,
                reached_threshold: "Free shipping included",
              },
            },
          },
          { headers, validateStatus: () => true },
        )
        expect(invalid.status).toBe(400)

        const missingAmountToken = await api.post(
          "/admin/storefront-settings",
          {
            settings: {
              ...updatedSettings,
              delivery_progress_wording: {
                ...updatedSettings.delivery_progress_wording,
                below_threshold: "Keep shopping for standard delivery.",
              },
            },
          },
          { headers, validateStatus: () => true },
        )
        expect(missingAmountToken.status).toBe(400)

        const invalidInterval = await api.post(
          "/admin/storefront-settings",
          {
            settings: {
              ...updatedSettings,
              lookbook_autoplay: {
                ...updatedSettings.lookbook_autoplay,
                interval_ms: 2500,
              },
            },
          },
          { headers, validateStatus: () => true },
        )
        expect(invalidInterval.status).toBe(400)

        const restored = await api.post(
          "/admin/storefront-settings",
          { settings: original.data.settings },
          { headers },
        )
        expect(restored.status).toBe(200)
      })
    })

    describe("Looks Admin API CRUD", () => {
      let id: string

      it("creates, reads, updates, and deletes a look and its pieces", async () => {
        const created = await api.post(
          "/admin/looks",
          {
            look_number: "Look 01",
            title: "Integration Look",
            handle: "integration-look",
            bundle_price_kes: 3000,
            items: [
              { product_id: "prod_bra", label: "Bra", position: 1 },
              { product_id: "prod_brief", label: "Brief", position: 2 },
            ],
          },
          { headers },
        )
        expect(created.status).toBe(201)
        id = created.data.look.id
        expect(created.data.look.items).toHaveLength(2)
        const firstItemId = created.data.look.items[0].id

        const listed = await api.get("/admin/looks", { headers })
        expect(listed.status).toBe(200)
        expect(listed.data.looks.some((look: { id: string }) => look.id === id)).toBe(true)

        const read = await api.get(`/admin/looks/${id}`, { headers })
        expect(read.status).toBe(200)
        expect(read.data.look.look_number).toBe("Look 01")

        const hotspotUpdate = await api.post(
          `/admin/looks/${id}`,
          {
            hotspots: {
              points: [{ look_item_id: firstItemId, x: 42, y: 58 }],
            },
          },
          { headers },
        )
        expect(hotspotUpdate.status).toBe(200)
        expect(hotspotUpdate.data.look.hotspots.points).toEqual([
          { look_item_id: firstItemId, x: 42, y: 58 },
        ])

        const foreignHotspot = await api.post(
          `/admin/looks/${id}`,
          {
            hotspots: {
              points: [{ look_item_id: "look_item_not_owned", x: 50, y: 50 }],
            },
          },
          { headers, validateStatus: () => true },
        )
        expect(foreignHotspot.status).toBe(400)

        const updated = await api.post(
          `/admin/looks/${id}`,
          { title: "Updated Integration Look" },
          { headers },
        )
        expect(updated.status).toBe(200)
        expect(updated.data.look.title).toBe("Updated Integration Look")

        const deleted = await api.delete(`/admin/looks/${id}`, { headers })
        expect(deleted.status).toBe(200)
        expect(deleted.data.deleted).toBe(true)
      })
    })

    describe("Reviews Admin API CRUD", () => {
      let id: string

      it("creates, reads, moderates, and deletes a review", async () => {
        const created = await api.post(
          "/admin/reviews",
          {
            customer_id: "cus_integration",
            order_id: "order_integration",
            product_id: "prod_integration",
            rating: 5,
            fit_feedback: "true_to_size",
          },
          { headers },
        )
        expect(created.status).toBe(201)
        id = created.data.review.id
        expect(created.data.review.verified_purchase).toBe(false)

        const listed = await api.get("/admin/reviews", { headers })
        expect(listed.status).toBe(200)
        expect(listed.data.reviews.some((review: { id: string }) => review.id === id)).toBe(true)

        const read = await api.get(`/admin/reviews/${id}`, { headers })
        expect(read.status).toBe(200)
        expect(read.data.review.status).toBe("pending")

        const updated = await api.post(
          `/admin/reviews/${id}`,
          { status: "approved" },
          { headers },
        )
        expect(updated.status).toBe(200)
        expect(updated.data.review.moderator_id).toBeTruthy()

        const deleted = await api.delete(`/admin/reviews/${id}`, { headers })
        expect(deleted.status).toBe(200)
        expect(deleted.data.deleted).toBe(true)
      })
    })

    describe("Wishlist Admin API CRUD", () => {
      let id: string

      it("creates, reads, updates, and deletes a wishlist item", async () => {
        const created = await api.post(
          "/admin/wishlist-items",
          {
            customer_id: "cus_integration",
            product_id: "prod_integration",
            variant_id: null,
          },
          { headers },
        )
        expect(created.status).toBe(201)
        id = created.data.item.id

        const listed = await api.get("/admin/wishlist-items", { headers })
        expect(listed.status).toBe(200)
        expect(listed.data.items.some((item: { id: string }) => item.id === id)).toBe(true)

        const read = await api.get(`/admin/wishlist-items/${id}`, { headers })
        expect(read.status).toBe(200)
        expect(read.data.item.product_id).toBe("prod_integration")

        const updated = await api.post(
          `/admin/wishlist-items/${id}`,
          { variant_id: "variant_integration" },
          { headers },
        )
        expect(updated.status).toBe(200)
        expect(updated.data.item.variant_id).toBe("variant_integration")

        const deleted = await api.delete(`/admin/wishlist-items/${id}`, { headers })
        expect(deleted.status).toBe(200)
        expect(deleted.data.deleted).toBe(true)
      })
    })

    describe("Search History Admin API CRUD", () => {
      let id: string

      it("creates, reads, updates, and deletes a search entry", async () => {
        const created = await api.post(
          "/admin/search-history",
          {
            customer_id: "cus_integration",
            query: "Bra",
          },
          { headers },
        )
        expect(created.status).toBe(201)
        id = created.data.entry.id
        expect(created.data.entry.normalized_query).toBe("bra")

        const listed = await api.get("/admin/search-history", { headers })
        expect(listed.status).toBe(200)
        expect(listed.data.entries.some((entry: { id: string }) => entry.id === id)).toBe(true)

        const read = await api.get(`/admin/search-history/${id}`, { headers })
        expect(read.status).toBe(200)
        expect(read.data.entry.query).toBe("Bra")

        const updated = await api.post(
          `/admin/search-history/${id}`,
          { query: "Briefs" },
          { headers },
        )
        expect(updated.status).toBe(200)
        expect(updated.data.entry.normalized_query).toBe("briefs")

        const deleted = await api.delete(`/admin/search-history/${id}`, { headers })
        expect(deleted.status).toBe(200)
        expect(deleted.data.deleted).toBe(true)
      })
    })

    describe("Anonymous search analytics API", () => {
      it("records query counts without customer or session identifiers", async () => {
        const recorded = await api.post(
          "/store/search-analytics",
          {
            query: "Integration query",
            result_count: 0,
            customer_id: "cus_private",
          },
          {
            headers: storeHeaders,
            validateStatus: () => true,
          },
        )
        expect(recorded.status).toBe(400)

        const accepted = await api.post(
          "/store/search-analytics",
          {
            query: "Integration query",
            result_count: 0,
          },
          { headers: storeHeaders },
        )
        expect(accepted.status).toBe(201)
        expect(accepted.data).not.toHaveProperty("customer_id")
        expect(accepted.data).not.toHaveProperty("session_id")

        const report = await api.get("/admin/search-analytics", { headers })
        expect(report.status).toBe(200)
        expect(
          report.data.queries.some(
            (query: {
              query: string
              search_count: number
              zero_result_count: number
            }) =>
              query.query === "integration query" &&
              query.search_count === 1 &&
              query.zero_result_count === 1,
          ),
        ).toBe(true)
        expect(report.data).not.toHaveProperty("customer_id")
        expect(report.data).not.toHaveProperty("session_id")
      })
    })

    describe("Guest search-history privacy", () => {
      it("rejects guest history reads and writes while accepting no session identifiers", async () => {
        const read = await api.get("/store/search-history", {
          headers: storeHeaders,
          validateStatus: () => true,
        })
        expect(read.status).toBe(401)

        const write = await api.post(
          "/store/search-history",
          {
            query: "Guest query",
            session_id: "0218ee34-69a7-4bfc-a0f8-d2f635e48e71",
          },
          {
            headers: storeHeaders,
            validateStatus: () => true,
          },
        )
        expect(write.status).toBe(400)
      })
    })

    describe("Customer Store API search history and wishlist", () => {
      it("applies history retention and ownership rules, persists wishlist items, and clears history on account deletion", async () => {
        const container = getContainer() as MedusaContainer
        const email = `search-history-${Date.now()}@test.local`
        const { result: [customer] } = await createCustomersWorkflow(container).run({
          input: { customersData: [{ email }] },
        })
        const auth = container.resolve(Modules.AUTH)
        const identity = await auth.createAuthIdentities({
          provider_identities: [
            {
              provider: "emailpass",
              entity_id: email,
              provider_metadata: { password: "local-test-password" },
            },
          ],
          app_metadata: { customer_id: customer.id },
        })
        const secret = process.env.JWT_SECRET
        if (!secret) {
          throw new Error("JWT_SECRET must be set for Store API integration tests.")
        }
        const customerHeaders = {
          ...storeHeaders,
          authorization: `Bearer ${generateJwtToken(
            {
              actor_id: customer.id,
              actor_type: "customer",
              auth_identity_id: identity.id,
            },
            { secret, expiresIn: "1d" },
          )}`,
        }

        for (let index = 0; index < 11; index += 1) {
          const created = await api.post(
            "/store/search-history",
            { query: `History ${index}` },
            { headers: customerHeaders },
          )
          expect(created.status).toBe(201)
        }

        const historyService =
          container.resolve<LuxeSearchHistoryModuleService>(
            LUXE_SEARCH_HISTORY_MODULE,
          )
        const expiredEntry = {
          customer_id: customer.id,
          query: "Expired history",
          normalized_query: "expired history",
          created_at: new Date(Date.now() - SEARCH_HISTORY_RETENTION_MS - 1),
        }
        await historyService.createSearchHistoryEntries(expiredEntry)
        const history = await api.get("/store/search-history", {
          headers: customerHeaders,
        })
        expect(history.status).toBe(200)
        expect(history.data.entries).toHaveLength(10)
        expect(
          history.data.entries.some(
            (entry: { query: string }) => entry.query === "History 0",
          ),
        ).toBe(false)
        expect(
          history.data.entries.some(
            (entry: { query: string }) => entry.query === "Expired history",
          ),
        ).toBe(false)

        const deleteId = history.data.entries[0].id
        const deleted = await api.delete(`/store/search-history/${deleteId}`, {
          headers: customerHeaders,
        })
        expect(deleted.status).toBe(200)
        const afterDelete = await api.get("/store/search-history", {
          headers: customerHeaders,
        })
        expect(afterDelete.data.entries).toHaveLength(9)
        expect(
          afterDelete.data.entries.some(
            (entry: { id: string }) => entry.id === deleteId,
          ),
        ).toBe(false)

        const { result: [product] } = await createProductsWorkflow(container).run({
          input: {
            products: [
              {
                title: "Customer Wishlist Integration Product",
                handle: `customer-wishlist-${Date.now()}`,
                status: "published",
                sales_channels: [{ id: salesChannelId }],
                options: [{ title: "Size", values: ["M"] }],
                variants: [
                  {
                    title: "M",
                    sku: `WISHLIST-${Date.now()}`,
                    options: { Size: "M" },
                    prices: [{ amount: 1000, currency_code: "kes" }],
                  },
                ],
              },
            ],
          },
        })
        const saved = await api.post(
          "/store/wishlist",
          { product_id: product.id },
          { headers: customerHeaders },
        )
        expect(saved.status).toBe(201)
        const savedItems = await api.get("/store/wishlist", {
          headers: customerHeaders,
        })
        expect(
          savedItems.data.items.some(
            (item: { product_id: string }) => item.product_id === product.id,
          ),
        ).toBe(true)
        const removed = await api.delete(
          `/store/wishlist/${saved.data.item.id}`,
          { headers: customerHeaders },
        )
        expect(removed.status).toBe(200)

        const cleared = await api.delete("/store/search-history", {
          headers: customerHeaders,
        })
        expect(cleared.status).toBe(200)
        const afterClear = await api.get("/store/search-history", {
          headers: customerHeaders,
        })
        expect(afterClear.data.entries).toHaveLength(0)

        await api.post(
          "/store/search-history",
          { query: "Delete with account" },
          { headers: customerHeaders },
        )
        await removeCustomerAccountWorkflow(container).run({
          input: { customerId: customer.id },
        })
        let remainingHistory = await historyService.listSearchHistoryEntries({
          customer_id: customer.id,
        })
        for (let attempt = 0; remainingHistory.length > 0 && attempt < 20; attempt += 1) {
          await new Promise((resolve) => setTimeout(resolve, 100))
          remainingHistory = await historyService.listSearchHistoryEntries({
            customer_id: customer.id,
          })
        }
        expect(remainingHistory).toHaveLength(0)
      })
    })
  },
})

jest.setTimeout(60 * 1000)
