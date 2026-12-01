/// <reference types="jest" />

import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import type { MedusaContainer } from "@medusajs/framework"
import {
  generateJwtToken,
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
  ProductStatus,
} from "@medusajs/framework/utils"
import {
  createApiKeysWorkflow,
  createCartWorkflow,
  createInventoryLevelsWorkflow,
  createProductsWorkflow,
  createShippingProfilesWorkflow,
  createStockLocationsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
} from "@medusajs/medusa/core-flows"
import initialDataSeed from "../../src/migration-scripts/initial-data-seed"

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let adminHeaders: Record<string, string>
    let storeHeaders: Record<string, string>
    let lookId: string
    let braItemId: string
    let briefItemId: string
    let braVariantId: string
    let briefMediumVariantId: string
    let briefSmallVariantId: string
    let braProductId: string
    let briefProductId: string
    let regionId: string
    let salesChannelId: string

    beforeAll(async () => {
      const container = getContainer() as MedusaContainer
      await initialDataSeed({ container })

      const query = container.resolve(ContainerRegistrationKeys.QUERY)
      const { data: salesChannels } = await query.graph({
        entity: "sales_channel",
        fields: ["id", "name"],
      })
      const salesChannel = salesChannels.find(
        (channel) => channel.name === "Default Sales Channel"
      )
      if (!salesChannel) {
        throw new MedusaError(
          MedusaError.Types.UNEXPECTED_STATE,
          "The integration test sales channel could not be created."
        )
      }
      salesChannelId = salesChannel.id

      const { data: regions } = await query.graph({
        entity: "region",
        fields: ["id", "name", "currency_code"],
      })
      const region = regions.find(
        (candidate) =>
          candidate.name === "Kenya" && candidate.currency_code === "kes"
      )
      if (!region) {
        throw new MedusaError(
          MedusaError.Types.UNEXPECTED_STATE,
          "The integration test KES region could not be created."
        )
      }
      regionId = region.id

      const { result: [apiKey] } = await createApiKeysWorkflow(container).run({
        input: {
          api_keys: [
            {
              title: "Look bundle integration",
              type: "publishable",
              created_by: "integration-test",
            },
          ],
        },
      })
      await linkSalesChannelsToApiKeyWorkflow(container).run({
        input: { id: apiKey.id, add: [salesChannel.id] },
      })
      if (!apiKey.token) {
        throw new MedusaError(
          MedusaError.Types.UNEXPECTED_STATE,
          "The integration publishable API key did not include its token."
        )
      }
      storeHeaders = { "x-publishable-api-key": apiKey.token }

      const { result: [stockLocation] } =
        await createStockLocationsWorkflow(container).run({
          input: {
            locations: [
              {
                name: "Look bundle integration stock",
                address: {
                  address_1: "Integration test",
                  city: "Nairobi",
                  country_code: "ke",
                },
              },
            ],
          },
        })
      await linkSalesChannelsToStockLocationWorkflow(container).run({
        input: { id: stockLocation.id, add: [salesChannel.id] },
      })

      const { data: shippingProfiles } = await query.graph({
        entity: "shipping_profile",
        fields: ["id"],
      })
      let shippingProfileId = shippingProfiles[0]?.id
      if (!shippingProfileId) {
        const { result: [shippingProfile] } =
          await createShippingProfilesWorkflow(container).run({
            input: {
              data: [
                {
                  name: "Look bundle integration",
                  type: "default",
                },
              ],
            },
          })
        shippingProfileId = shippingProfile.id
      }

      const { result: products } = await createProductsWorkflow(container).run({
        input: {
          products: [
            {
              title: "Integration Bra",
              handle: "integration-bra",
              status: ProductStatus.PUBLISHED,
              shipping_profile_id: shippingProfileId,
              sales_channels: [{ id: salesChannel.id }],
              options: [
                { title: "Band", values: ["34"] },
                { title: "Cup", values: ["C"] },
              ],
              variants: [
                {
                  title: "34C",
                  sku: "INTEGRATION-BRA-34C",
                  options: { Band: "34", Cup: "C" },
                  manage_inventory: true,
                  allow_backorder: false,
                  prices: [{ amount: 2200, currency_code: "kes" }],
                },
              ],
            },
            {
              title: "Integration Brief",
              handle: "integration-brief",
              status: ProductStatus.PUBLISHED,
              shipping_profile_id: shippingProfileId,
              sales_channels: [{ id: salesChannel.id }],
              options: [{ title: "Size", values: ["S", "M"] }],
              variants: [
                {
                  title: "Small",
                  sku: "INTEGRATION-BRIEF-S",
                  options: { Size: "S" },
                  manage_inventory: true,
                  allow_backorder: false,
                  prices: [{ amount: 650, currency_code: "kes" }],
                },
                {
                  title: "Medium",
                  sku: "INTEGRATION-BRIEF-M",
                  options: { Size: "M" },
                  manage_inventory: true,
                  allow_backorder: false,
                  prices: [{ amount: 650, currency_code: "kes" }],
                },
              ],
            },
          ],
        },
      })
      const bra = products[0]
      const brief = products[1]
      if (!bra || !brief) {
        throw new MedusaError(
          MedusaError.Types.UNEXPECTED_STATE,
          "The integration bundle products could not be created."
        )
      }
      braProductId = bra.id
      briefProductId = brief.id
      const braVariant = bra.variants[0]
      const briefSmallVariant = brief.variants.find(
        (variant) => variant.sku === "INTEGRATION-BRIEF-S"
      )
      const briefMediumVariant = brief.variants.find(
        (variant) => variant.sku === "INTEGRATION-BRIEF-M"
      )
      if (!braVariant || !briefSmallVariant || !briefMediumVariant) {
        throw new MedusaError(
          MedusaError.Types.UNEXPECTED_STATE,
          "The integration bundle variants could not be created."
        )
      }
      braVariantId = braVariant.id
      briefSmallVariantId = briefSmallVariant.id
      briefMediumVariantId = briefMediumVariant.id

      const { data: inventoryItems } = await query.graph({
        entity: "inventory_item",
        fields: ["id", "sku"],
        filters: {
          sku: [
            "INTEGRATION-BRA-34C",
            "INTEGRATION-BRIEF-S",
            "INTEGRATION-BRIEF-M",
          ],
        },
      })
      const inventoryBySku = new Map(
        inventoryItems.map((item) => [item.sku, item.id])
      )
      const levels = [
        ["INTEGRATION-BRA-34C", 2],
        ["INTEGRATION-BRIEF-S", 0],
        ["INTEGRATION-BRIEF-M", 2],
      ].map(([sku, stocked_quantity]) => {
        const inventory_item_id = inventoryBySku.get(String(sku))
        if (!inventory_item_id) {
          throw new MedusaError(
            MedusaError.Types.NOT_FOUND,
            `No inventory item was created for ${sku}.`
          )
        }
        return {
          inventory_item_id,
          location_id: stockLocation.id,
          stocked_quantity: Number(stocked_quantity),
        }
      })
      await createInventoryLevelsWorkflow(container).run({
        input: { inventory_levels: levels },
      })

      const secret = process.env.JWT_SECRET
      if (!secret) {
        throw new Error("JWT_SECRET must be set for Admin API integration tests.")
      }
      const users = container.resolve(Modules.USER)
      const auth = container.resolve(Modules.AUTH)
      const user = await users.createUsers({
        email: "luxe-look-bundle@test.local",
      })
      const identity = await auth.createAuthIdentities({
        provider_identities: [
          {
            provider: "emailpass",
            entity_id: "luxe-look-bundle@test.local",
            provider_metadata: { password: "local-test-password" },
          },
        ],
        app_metadata: { user_id: user.id },
      })
      adminHeaders = {
        authorization: `Bearer ${generateJwtToken(
          {
            actor_id: user.id,
            actor_type: "user",
            auth_identity_id: identity.id,
          },
          { secret, expiresIn: "1d" }
        )}`,
      }

      const createdLook = await api.post(
        "/admin/looks",
        {
          look_number: "Look 01",
          title: "Integration Bundle",
          handle: "integration-bundle",
          status: "published",
          bundle_price_kes: 2500,
          items: [
            {
              product_id: braProductId,
              label: "Bra",
              position: 1,
            },
            {
              product_id: briefProductId,
              label: "Brief",
              position: 2,
            },
          ],
        },
        { headers: adminHeaders }
      )
      lookId = createdLook.data.look.id
      braItemId = createdLook.data.look.items[0].id
      briefItemId = createdLook.data.look.items[1].id
    })

    it("adds mixed-size pieces at the bundle price and rejects an out-of-stock SKU", async () => {
      const container = getContainer() as MedusaContainer
      const { result: cart } = await createCartWorkflow(container).run({
        input: { region_id: regionId, sales_channel_id: salesChannelId },
      })
      const added = await api.post(
        `/store/carts/${cart.id}/looks/${lookId}`,
        {
          pieces: [
            { look_item_id: braItemId, variant_id: braVariantId },
            { look_item_id: briefItemId, variant_id: briefMediumVariantId },
          ],
        },
        { headers: storeHeaders }
      )
      expect(added.status).toBe(200)

      const bundleItems = added.data.cart.items.filter(
        (item: { metadata?: Record<string, unknown> }) =>
          item.metadata?.luxe_look_id === lookId
      )
      expect(bundleItems).toHaveLength(2)
      expect(
        bundleItems.map((item: { is_discountable: boolean }) => item.is_discountable)
      ).toEqual([false, false])
      expect(
        bundleItems.reduce(
          (
            total: number,
            item: { unit_price: number; quantity: number }
          ) => total + item.unit_price * item.quantity,
          0
        )
      ).toBe(2500)
      expect(new Set(bundleItems.map((item: { variant_id: string }) => item.variant_id))).toEqual(
        new Set([braVariantId, briefMediumVariantId])
      )

      const { result: outOfStockCart } = await createCartWorkflow(container).run({
        input: { region_id: regionId, sales_channel_id: salesChannelId },
      })
      const failure = await api
        .post(
          `/store/carts/${outOfStockCart.id}/looks/${lookId}`,
          {
            pieces: [
              { look_item_id: braItemId, variant_id: braVariantId },
              { look_item_id: briefItemId, variant_id: briefSmallVariantId },
            ],
          },
          { headers: storeHeaders }
        )
        .then(
          () => null,
          (error: { response?: { status?: number } }) => error
        )
      expect(failure?.response?.status).toBeGreaterThanOrEqual(400)

      const { data: unchangedCarts } = await container
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
          entity: "cart",
          fields: ["id", "items.id"],
          filters: { id: outOfStockCart.id },
        })
      expect(unchangedCarts[0]?.items ?? []).toHaveLength(0)
    })
  },
})

jest.setTimeout(120 * 1000)
