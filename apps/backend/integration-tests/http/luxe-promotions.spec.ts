/// <reference types="jest" />

import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import type { MedusaContainer } from "@medusajs/framework"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import {
  addToCartWorkflow,
  createApiKeysWorkflow,
  createCartWorkflow,
  createOrderWorkflow,
  createProductCategoriesWorkflow,
  createProductsWorkflow,
  createPromotionsWorkflow,
  createShippingProfilesWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  updateCartWorkflow,
} from "@medusajs/medusa/core-flows"
import initialDataSeed from "../../src/migration-scripts/initial-data-seed"
import {
  GUEST_EMAIL_VERIFICATION_KEY,
  createGuestEmailVerification,
} from "../../src/lib/guest-email-verification"

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let storeHeaders: Record<string, string>
    let regionId: string
    let salesChannelId: string
    let pantiesCategoryId: string
    let pantySmallVariantId: string
    let pantyMediumVariantId: string
    let pajamasVariantId: string
    let braVariantId: string

    beforeAll(async () => {
      const container = getContainer() as MedusaContainer
      await initialDataSeed({ container })

      const query = container.resolve(ContainerRegistrationKeys.QUERY)
      const { data: salesChannels } = await query.graph({
        entity: "sales_channel",
        fields: ["id", "name"],
      })
      const salesChannel = salesChannels.find(
        (channel) => channel.name === "Default Sales Channel",
      )
      if (!salesChannel) {
        throw new MedusaError(
          MedusaError.Types.UNEXPECTED_STATE,
          "The promotion integration sales channel could not be created.",
        )
      }
      salesChannelId = salesChannel.id

      const { data: regions } = await query.graph({
        entity: "region",
        fields: ["id", "currency_code"],
      })
      const region = regions.find(
        (candidate) => candidate.currency_code === "kes",
      )
      if (!region) {
        throw new MedusaError(
          MedusaError.Types.UNEXPECTED_STATE,
          "The promotion integration KES region could not be created.",
        )
      }
      regionId = region.id

      const { result: [apiKey] } = await createApiKeysWorkflow(container).run({
        input: {
          api_keys: [
            {
              title: "Luxe promotion integration",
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
        throw new MedusaError(
          MedusaError.Types.UNEXPECTED_STATE,
          "The promotion integration API key has no token.",
        )
      }
      storeHeaders = { "x-publishable-api-key": apiKey.token }

      const { result: categories } =
        await createProductCategoriesWorkflow(container).run({
          input: {
            product_categories: [
              { name: "Panties", handle: "panties", is_active: true },
              { name: "Sleepwear", handle: "sleepwear", is_active: true },
              { name: "Bras", handle: "bras", is_active: true },
            ],
          },
        })
      const categoryIds = new Map(
        categories.map((category) => [category.handle, category.id]),
      )
      const pantiesCategory = categoryIds.get("panties")
      const pajamasCategory = categoryIds.get("sleepwear")
      const brasCategory = categoryIds.get("bras")
      if (!pantiesCategory || !pajamasCategory || !brasCategory) {
        throw new MedusaError(
          MedusaError.Types.UNEXPECTED_STATE,
          "The promotion integration categories could not be created.",
        )
      }
      pantiesCategoryId = pantiesCategory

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
                  name: "Promotion integration",
                  type: "default",
                },
              ],
            },
          })
        shippingProfileId = shippingProfile.id
      }

      const products = await createProductsWorkflow(container).run({
        input: {
          products: [
            {
              title: "Integration Panties",
              handle: "integration-panties",
              status: "published",
              category_ids: [pantiesCategory],
              shipping_profile_id: shippingProfileId,
              sales_channels: [{ id: salesChannelId }],
              options: [{ title: "Size", values: ["S", "M"] }],
              variants: [
                {
                  title: "Small",
                  sku: "INTEGRATION-PANTY-S",
                  options: { Size: "S" },
                  manage_inventory: false,
                  allow_backorder: true,
                  prices: [{ amount: 1000, currency_code: "kes" }],
                },
                {
                  title: "Medium",
                  sku: "INTEGRATION-PANTY-M",
                  options: { Size: "M" },
                  manage_inventory: false,
                  allow_backorder: true,
                  prices: [{ amount: 1000, currency_code: "kes" }],
                },
              ],
            },
            {
              title: "Integration Christmas Pajamas",
              handle: "integration-christmas-pajamas",
              status: "published",
              category_ids: [pajamasCategory],
              shipping_profile_id: shippingProfileId,
              sales_channels: [{ id: salesChannelId }],
              options: [{ title: "Size", values: ["M"] }],
              variants: [
                {
                  title: "Medium",
                  sku: "INTEGRATION-PAJAMAS-M",
                  options: { Size: "M" },
                  manage_inventory: false,
                  allow_backorder: true,
                  prices: [{ amount: 4200, currency_code: "kes" }],
                },
              ],
            },
            {
              title: "Integration Bra",
              handle: "integration-promo-bra",
              status: "published",
              category_ids: [brasCategory],
              shipping_profile_id: shippingProfileId,
              sales_channels: [{ id: salesChannelId }],
              options: [{ title: "Size", values: ["M"] }],
              variants: [
                {
                  title: "Medium",
                  sku: "INTEGRATION-PROMO-BRA-M",
                  options: { Size: "M" },
                  manage_inventory: false,
                  allow_backorder: true,
                  prices: [{ amount: 2000, currency_code: "kes" }],
                },
              ],
            },
          ],
        },
      })
      const [panties, pajamas, bra] = products.result
      const pantySmall = panties?.variants.find(
        (variant) => variant.sku === "INTEGRATION-PANTY-S",
      )
      const pantyMedium = panties?.variants.find(
        (variant) => variant.sku === "INTEGRATION-PANTY-M",
      )
      const pajamasVariant = pajamas?.variants[0]
      const braVariant = bra?.variants[0]
      if (!pantySmall || !pantyMedium || !pajamasVariant || !braVariant) {
        throw new MedusaError(
          MedusaError.Types.UNEXPECTED_STATE,
          "The promotion integration variants could not be created.",
        )
      }
      pantySmallVariantId = pantySmall.id
      pantyMediumVariantId = pantyMedium.id
      pajamasVariantId = pajamasVariant.id
      braVariantId = braVariant.id

      await createPromotionsWorkflow(container).run({
        input: {
          promotionsData: [
            {
              code: "WELCOME10",
              type: "standard",
              status: "active",
              is_automatic: false,
              is_tax_inclusive: true,
              application_method: {
                type: "percentage",
                target_type: "items",
                allocation: "across",
                value: 10,
                currency_code: "kes",
              },
              rules: [
                {
                  attribute: "item_subtotal",
                  operator: "gte",
                  values: ["2000"],
                },
                {
                  attribute: "luxe_welcome10_first_order_eligible",
                  operator: "eq",
                  values: ["true"],
                },
              ],
            },
            {
              code: "PANTY3PACK",
              type: "standard",
              status: "active",
              is_automatic: true,
              is_tax_inclusive: true,
              application_method: {
                type: "percentage",
                target_type: "items",
                allocation: "across",
                value: 15,
                currency_code: "kes",
                target_rules: [
                  {
                    attribute: "items.product.categories.id",
                    operator: "eq",
                    values: [pantiesCategory],
                  },
                ],
              },
              rules: [
                {
                  attribute: "luxe_panty3pack_quantity_eligible",
                  operator: "eq",
                  values: ["true"],
                },
              ],
            },
            {
              code: "FESTIVE15",
              type: "standard",
              status: "inactive",
              is_automatic: false,
              is_tax_inclusive: true,
              application_method: {
                type: "percentage",
                target_type: "items",
                allocation: "across",
                value: 15,
                currency_code: "kes",
                target_rules: [
                  {
                    attribute: "items.product.id",
                    operator: "eq",
                    values: [pajamas.id],
                  },
                ],
              },
            },
          ],
        },
      })
    })

    async function createCart(email: string) {
      const { result } = await createCartWorkflow(
        getContainer() as MedusaContainer,
      ).run({
        input: { region_id: regionId, sales_channel_id: salesChannelId, email },
      })
      return result
    }

    async function addItem(
      cartId: string,
      variantId: string,
      quantity: number,
      metadata?: Record<string, unknown>,
      isDiscountable = true,
    ) {
      await addToCartWorkflow(getContainer() as MedusaContainer).run({
        input: {
          cart_id: cartId,
          items: [
            {
              variant_id: variantId,
              quantity,
              metadata,
              is_discountable: isDiscountable,
            },
          ],
        },
      })
    }

    async function applyPromotions(cartId: string, codes: string[]) {
      return api.post(
        `/store/carts/${cartId}/promotions`,
        { promo_codes: codes },
        { headers: storeHeaders },
      )
    }

    async function retrieveCart(cartId: string) {
      const query = (getContainer() as MedusaContainer).resolve(
        ContainerRegistrationKeys.QUERY,
      )
      const { data } = await query.graph({
        entity: "cart",
        fields: [
          "id",
          "discount_total",
          "item_subtotal",
          "promotions.code",
          "items.is_discountable",
          "items.adjustments.amount",
          "items.metadata",
        ],
        filters: { id: cartId },
      })
      const cart = data[0]
      if (!cart) {
        throw new MedusaError(
          MedusaError.Types.NOT_FOUND,
          `Integration cart "${cartId}" was not found.`,
        )
      }
      return cart
    }

    async function setGuestEmailVerified(cart: {
      id: string
      email?: string | null
      region_id?: string
    }) {
      if (!cart.email) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          "A guest email is required for verification.",
        )
      }
      const verifiedEmail = createGuestEmailVerification(
        cart.id,
        cart.email,
        Date.now() + 60 * 60 * 1000,
      )
      const metadata = { [GUEST_EMAIL_VERIFICATION_KEY]: verifiedEmail }
      await updateCartWorkflow(getContainer() as MedusaContainer).run({
        input: {
          id: cart.id,
          region_id: cart.region_id,
          metadata,
        },
      })
    }

    it("requires the KES 2,000 tax-inclusive item subtotal and verified guest email", async () => {
      const belowMinimumCart = await createCart("below-minimum@test.local")
      await addItem(belowMinimumCart.id, pantySmallVariantId, 1)
      const belowMinimum = await applyPromotions(belowMinimumCart.id, [
        "WELCOME10",
      ]).then(
        () => null,
        (error: { response?: { status?: number; data?: { message?: string } } }) =>
          error,
      )
      expect(belowMinimum?.response?.status).toBe(400)
      expect(belowMinimum?.response?.data?.message).toContain("KES 2,000")

      const unverifiedCart = await createCart("unverified@test.local")
      await addItem(unverifiedCart.id, pajamasVariantId, 1)
      const unverified = await applyPromotions(unverifiedCart.id, [
        "WELCOME10",
      ]).then(
        () => null,
        (error: { response?: { status?: number; data?: { message?: string } } }) =>
          error,
      )
      expect(unverified?.response?.status).toBe(400)
      expect(unverified?.response?.data?.message).toContain(
        "Verify your checkout email",
      )
    })

    it("applies WELCOME10 to a verified first-order guest cart", async () => {
      const cart = await createCart("first-order@test.local")
      await addItem(cart.id, pajamasVariantId, 1)
      await setGuestEmailVerified(cart)

      await applyPromotions(cart.id, ["WELCOME10"])

      expect(Number((await retrieveCart(cart.id)).discount_total)).toBe(420)
    })

    it("sends a Resend verification link and consumes its token once", async () => {
      const previousEnvironment = {
        apiKey: process.env.RESEND_API_KEY,
        from: process.env.RESEND_FROM_EMAIL,
        storefrontUrl: process.env.STOREFRONT_URL,
      }
      const originalFetch = globalThis.fetch
      let emailBody: string | undefined
      process.env.RESEND_API_KEY = "integration-resend-key"
      process.env.RESEND_FROM_EMAIL = "verify@example.test"
      process.env.STOREFRONT_URL = "https://store.example.test"
      globalThis.fetch = async (input, init) => {
        if (String(input) === "https://api.resend.com/emails") {
          emailBody = typeof init?.body === "string" ? init.body : undefined
          return new Response(JSON.stringify({ id: "email_integration" }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          })
        }
        return originalFetch(input, init)
      }

      try {
        const cart = await createCart("verified-by-resend@test.local")
        const sent = await api.post(
          `/store/carts/${cart.id}/guest-email-verification`,
          { email: cart.email },
          { headers: storeHeaders },
        )
        expect(sent.status).toBe(202)
        expect(emailBody).toBeDefined()

        const message = JSON.parse(emailBody ?? "{}") as { text?: string }
        const verificationLink = message.text?.match(/https:\/\/\S+/)?.[0]
        if (!verificationLink) {
          throw new MedusaError(
            MedusaError.Types.UNEXPECTED_STATE,
            "The verification email did not contain its confirmation URL.",
          )
        }
        const token = new URL(verificationLink).searchParams.get("token")
        expect(token).toBeTruthy()

        const confirmed = await api.post(
          "/store/guest-email-verification",
          { cart_id: cart.id, token },
          { headers: storeHeaders },
        )
        expect(confirmed.status).toBe(200)

        const replay = await api
          .post(
            "/store/guest-email-verification",
            { cart_id: cart.id, token },
            { headers: storeHeaders },
          )
          .then(
            () => null,
            (error: { response?: { status?: number } }) => error,
          )
        expect(replay?.response?.status).toBe(400)

        await addItem(cart.id, pajamasVariantId, 1)
        await applyPromotions(cart.id, ["WELCOME10"])
        expect(Number((await retrieveCart(cart.id)).discount_total)).toBe(420)
      } finally {
        globalThis.fetch = originalFetch
        for (const [key, value] of Object.entries({
          RESEND_API_KEY: previousEnvironment.apiKey,
          RESEND_FROM_EMAIL: previousEnvironment.from,
          STOREFRONT_URL: previousEnvironment.storefrontUrl,
        })) {
          if (value === undefined) {
            delete process.env[key]
          } else {
            process.env[key] = value
          }
        }
      }
    })

    it("rejects WELCOME10 reuse when an earlier order exists for the verified email", async () => {
      const container = getContainer() as MedusaContainer
      const email = "used-welcome@test.local"
      await createOrderWorkflow(container).run({
        input: {
          region_id: regionId,
          email,
          currency_code: "kes",
          items: [
            {
              title: "Prior order",
              quantity: 1,
              unit_price: 500,
            },
          ],
        },
      })

      const cart = await createCart(email)
      await addItem(cart.id, pajamasVariantId, 1)
      await setGuestEmailVerified(cart)
      const failure = await applyPromotions(cart.id, ["WELCOME10"]).then(
        () => null,
        (error: { response?: { status?: number; data?: { message?: string } } }) =>
          error,
      )

      expect(failure?.response?.status).toBe(400)
      expect(failure?.response?.data?.message).toContain(
        "only on your first order",
      )
    })

    it("applies PANTY3PACK at three eligible panties and not at two", async () => {
      const twoItemCart = await createCart("two-panties@test.local")
      await addItem(twoItemCart.id, pantySmallVariantId, 2)
      await applyPromotions(twoItemCart.id, [])
      expect(Number((await retrieveCart(twoItemCart.id)).discount_total)).toBe(0)

      const threeItemCart = await createCart("three-panties@test.local")
      await addItem(threeItemCart.id, pantySmallVariantId, 3)
      await applyPromotions(threeItemCart.id, [])
      expect(Number((await retrieveCart(threeItemCart.id)).discount_total)).toBe(
        450,
      )
    })

    it("does not count or discount bundle panties toward PANTY3PACK", async () => {
      const cart = await createCart("bundle-panties@test.local")
      await addItem(cart.id, pantySmallVariantId, 2)
      await addItem(
        cart.id,
        pantyMediumVariantId,
        1,
        { luxe_look_id: "look_approved" },
        false,
      )

      await applyPromotions(cart.id, [])

      const updatedCart = await retrieveCart(cart.id)
      expect(Number(updatedCart.discount_total)).toBe(0)
      expect(
        updatedCart.items
          .filter((item) => item !== null && item.metadata?.luxe_look_id)
          .every((item) => item?.is_discountable === false),
      ).toBe(true)
    })

    it("applies only the larger of WELCOME10 and PANTY3PACK", async () => {
      const cart = await createCart("stacked-promos@test.local")
      await addItem(cart.id, pantySmallVariantId, 3)
      await addItem(cart.id, braVariantId, 1)
      await setGuestEmailVerified(cart)

      await applyPromotions(cart.id, ["WELCOME10"])

      expect(Number((await retrieveCart(cart.id)).discount_total)).toBe(500)
    })

    it("keeps FESTIVE15 inactive without dates and allows only one code", async () => {
      const festiveCart = await createCart("festive@test.local")
      await addItem(festiveCart.id, pajamasVariantId, 1)
      const festiveFailure = await applyPromotions(festiveCart.id, [
        "FESTIVE15",
      ]).then(
        () => null,
        (error: { response?: { status?: number } }) => error,
      )
      expect(
        festiveFailure?.response?.status === undefined ||
          festiveFailure.response.status >= 400,
      ).toBe(true)
      expect(Number((await retrieveCart(festiveCart.id)).discount_total)).toBe(0)
      const query = (getContainer() as MedusaContainer).resolve(
        ContainerRegistrationKeys.QUERY,
      )
      const { data: festivePromotions } = await query.graph({
        entity: "promotion",
        fields: ["code", "status"],
        filters: { code: "FESTIVE15" },
      })
      expect(festivePromotions[0]?.status).toBe("inactive")

      const multiCodeCart = await createCart("multi-code@test.local")
      const multiCodeFailure = await applyPromotions(multiCodeCart.id, [
        "WELCOME10",
        "FESTIVE15",
      ]).then(
        () => null,
        (error: { response?: { status?: number; data?: { message?: string } } }) =>
          error,
      )
      expect(multiCodeFailure?.response?.status).toBe(400)
      expect(multiCodeFailure?.response?.data?.message).toContain(
        "Only one promotion code",
      )
    })
  },
})

jest.setTimeout(120 * 1000)
