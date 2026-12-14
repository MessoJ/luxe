/// <reference types="jest" />

import { readFile } from "node:fs/promises"
import { resolve } from "node:path"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import type { MedusaContainer } from "@medusajs/framework"
import {
  ContainerRegistrationKeys,
  generateJwtToken,
  Modules,
} from "@medusajs/framework/utils"
import {
  createApiKeysWorkflow,
  createProductsWorkflow,
  createRegionsWorkflow,
  createSalesChannelsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import { processMediaAsset } from "../../src/lib/media-asset-processing"
import {
  getLuxeMediaService,
  type MediaAssetRecord,
} from "../../src/lib/media-assets"
import { LUXE_MEDIA_METADATA_KEY } from "../../src/modules/luxe-media/constants"

const rootPath = resolve(__dirname, "../../../../")
const uploadFixtures = [
  {
    filename: "media-upload-first.jpeg",
    path: resolve(rootPath, "assets/seed-media/lace-lingerie-set.jpeg"),
  },
  {
    filename: "media-upload-replacement.jpeg",
    path: resolve(rootPath, "assets/seed-media/seamless-bras.jpeg"),
  },
]

async function waitForReadyAsset(
  assetId: string,
  container: MedusaContainer,
): Promise<MediaAssetRecord> {
  const service = getLuxeMediaService(container)
  let asset = (await service.retrieveMediaAsset(assetId)) as MediaAssetRecord
  if (asset.status === "ready") {
    return asset
  }

  if (asset.status !== "processing") {
    try {
      asset = await processMediaAsset(assetId, container)
    } catch (error) {
      asset = (await service.retrieveMediaAsset(assetId)) as MediaAssetRecord
      if (asset.status !== "processing") {
        throw error
      }
    }
  }

  const deadline = Date.now() + 120_000
  while (Date.now() < deadline) {
    asset = (await service.retrieveMediaAsset(assetId)) as MediaAssetRecord
    if (asset.status === "ready") {
      return asset
    }
    if (asset.status === "failed") {
      throw new Error(
        `Media processing failed: ${asset.error ?? "no error details"}`,
      )
    }
    await new Promise((resolve) => setTimeout(resolve, 300))
  }

  throw new Error(`Timed out waiting for media asset ${assetId} to be ready.`)
}

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let container: MedusaContainer
    let adminHeaders: Record<string, string>
    let storeHeaders: Record<string, string>
    let regionId: string
    let salesChannelId: string

    beforeAll(async () => {
      container = getContainer() as MedusaContainer
      const users = container.resolve(Modules.USER)
      const auth = container.resolve(Modules.AUTH)
      const user = await users.createUsers({
        email: "luxe-media-admin@test.local",
      })
      const identity = await auth.createAuthIdentities({
        provider_identities: [
          {
            provider: "emailpass",
            entity_id: "luxe-media-admin@test.local",
            provider_metadata: { password: "local-test-password" },
          },
        ],
        app_metadata: { user_id: user.id },
      })
      const secret = process.env.JWT_SECRET
      if (!secret) {
        throw new Error("JWT_SECRET is required for the media Admin API test.")
      }

      adminHeaders = {
        authorization: `Bearer ${generateJwtToken(
          {
            actor_id: user.id,
            actor_type: "user",
            auth_identity_id: identity.id,
          },
          { secret, expiresIn: "1d" },
        )}`,
      }

      const query = container.resolve(ContainerRegistrationKeys.QUERY)
      const [{ data: regions }, { data: salesChannels }] = await Promise.all([
        query.graph({ entity: "region", fields: ["id"] }),
        query.graph({ entity: "sales_channel", fields: ["id"] }),
      ])
      regionId = regions[0]?.id
      salesChannelId = salesChannels[0]?.id
      if (!salesChannelId) {
        const { result } = await createSalesChannelsWorkflow(container).run({
          input: {
            salesChannelsData: [
              { name: "Media Integration Sales Channel" },
            ],
          },
        })
        salesChannelId = result[0]?.id
      }
      if (!regionId) {
        const { result } = await createRegionsWorkflow(container).run({
          input: {
            regions: [
              {
                name: "Media Integration Region",
                currency_code: "kes",
                countries: ["ke"],
              },
            ],
          },
        })
        regionId = result[0]?.id
      }
      if (!regionId || !salesChannelId) {
        throw new Error("A region and sales channel are required for media tests.")
      }

      const { result: [apiKey] } = await createApiKeysWorkflow(container).run({
        input: {
          api_keys: [
            {
              title: "Luxe media integration",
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
        throw new Error("The media Store API key did not include its token.")
      }
      storeHeaders = { "x-publishable-api-key": apiKey.token }
    })

    it("stores originals, processes variants, and replaces product media", async () => {
      const health = await api.get("/health")
      expect(health.status).toBe(200)
      const sourceBuffers = await Promise.all(
        uploadFixtures.map(({ path }) => readFile(path)),
      )
      expect(sourceBuffers[0].byteLength).toBeGreaterThan(2_000_000)
      const uploadedUrls: string[] = []
      const assetIds: string[] = []

      for (const [index, fixture] of uploadFixtures.entries()) {
        const formData = new FormData()
        formData.append(
          "files",
          new Blob([sourceBuffers[index]], { type: "image/jpeg" }),
          fixture.filename,
        )
        const uploaded = await fetch(
          new URL("/admin/uploads", api.defaults.baseURL),
          {
            method: "POST",
            headers: adminHeaders,
            body: formData,
            signal: AbortSignal.timeout(15_000),
          },
        )
        expect(uploaded.status).toBe(200)
        const uploadedBody = (await uploaded.json()) as {
          files: { url: string }[]
        }
        const uploadedFile = uploadedBody.files[0]
        uploadedUrls.push(uploadedFile.url)

        const listed = await api.get("/admin/media-assets", {
          headers: adminHeaders,
        })
        const asset = (listed.data.assets as MediaAssetRecord[]).find(
          (candidate) => candidate.original_url === uploadedFile.url,
        )
        expect(asset).toBeDefined()
        expect(asset?.status).toBe("queued")
        assetIds.push(asset!.id)

        const originalResponse = await fetch(uploadedFile.url)
        expect(originalResponse.ok).toBe(true)
        expect(Buffer.from(await originalResponse.arrayBuffer())).toEqual(
          sourceBuffers[index],
        )
      }

      const { result: [product] } = await createProductsWorkflow(container).run({
        input: {
          products: [
            {
              title: "Media Pipeline Integration Product",
              handle: `media-pipeline-${Date.now()}`,
              status: "published",
              thumbnail: uploadedUrls[0],
              images: [{ url: uploadedUrls[0] }],
              sales_channels: [{ id: salesChannelId }],
              options: [{ title: "Size", values: ["M"] }],
              variants: [
                {
                  title: "M",
                  sku: `MEDIA-${Date.now()}`,
                  options: { Size: "M" },
                  prices: [{ amount: 1000, currency_code: "kes" }],
                },
              ],
            },
          ],
        },
      })

      const service = getLuxeMediaService(container)
      const firstAsset = await waitForReadyAsset(assetIds[0], container)
      expect(firstAsset.status).toBe("ready")
      expect(firstAsset.original_width).toBeGreaterThan(0)
      expect(firstAsset.original_height).toBeGreaterThan(0)
      expect(firstAsset.blur_data_url).toMatch(/^data:image\/webp;base64,/)

      const firstUses = JSON.parse(firstAsset.variants_json) as Record<
        string,
        {
          variants: Record<
            string,
            { webp: { url: string; sizeBytes: number }; avif: { url: string } }
          >
        }
      >
      expect(Object.keys(firstUses)).toEqual(
        expect.arrayContaining([
          "productTile",
          "pdpGallery",
          "searchRow",
          "cartThumbnail",
          "adminPreview",
          "socialShare",
        ]),
      )
      const firstVariants = Object.values(firstUses).flatMap((use) =>
        Object.values(use.variants).flatMap((formats) => [
          formats.webp,
          formats.avif,
        ]),
      )
      expect(firstVariants).toHaveLength(18)
      expect(firstVariants.every((variant) => variant.url)).toBe(true)
      expect(
        Object.values(firstUses).flatMap((use) =>
          Object.values(use.variants).map((formats) => formats.webp.sizeBytes),
        ),
      ).toEqual(expect.arrayContaining([expect.any(Number)]))

      const initialProductResponse = await api.get("/store/products", {
        headers: storeHeaders,
        params: {
          id: product.id,
          region_id: regionId,
          fields: "+metadata",
        },
      })
      const firstStoreProduct = initialProductResponse.data.products[0]
      const firstMetadata = firstStoreProduct.metadata[LUXE_MEDIA_METADATA_KEY][
        uploadedUrls[0]
      ] as { status: string; uses: Record<string, { variants: Record<string, { webp: { url: string } }> }> }
      expect(firstMetadata.status).toBe("ready")
      const firstTileUrl =
        firstMetadata.uses.productTile.variants["384"].webp.url

      const createdLookResponse = await api.post(
        "/admin/looks",
        {
          look_number: "Look 98",
          title: "Media Pipeline Look",
          handle: `media-pipeline-look-${Date.now()}`,
          status: "published",
          hero_image_url: uploadedUrls[0],
          bundle_price_kes: 1000,
          items: [
            { product_id: product.id, label: "Piece one", position: 1 },
            { product_id: product.id, label: "Piece two", position: 2 },
          ],
        },
        { headers: adminHeaders },
      )
      expect(createdLookResponse.status).toBe(201)
      const lookId = createdLookResponse.data.look.id
      expect(
        createdLookResponse.data.look.metadata[LUXE_MEDIA_METADATA_KEY][
          uploadedUrls[0]
        ].status,
      ).toBe("ready")

      await updateProductsWorkflow(container).run({
        input: {
          products: [
            {
              id: product.id,
              thumbnail: uploadedUrls[1],
              images: [{ url: uploadedUrls[1] }],
            },
          ],
        },
      })
      const replacedLookResponse = await api.post(
        `/admin/looks/${lookId}`,
        { hero_image_url: uploadedUrls[1] },
        { headers: adminHeaders },
      )
      expect(replacedLookResponse.status).toBe(200)
      const secondAsset = await service.retrieveMediaAsset(assetIds[1])
      expect(["queued", "processing", "ready"]).toContain(secondAsset.status)
      await waitForReadyAsset(assetIds[1], container)

      const replacedProductResponse = await api.get("/store/products", {
        headers: storeHeaders,
        params: {
          id: product.id,
          region_id: regionId,
          fields: "+metadata",
        },
      })
      const replacedProduct = replacedProductResponse.data.products[0]
      const replacedMetadata = replacedProduct.metadata[
        LUXE_MEDIA_METADATA_KEY
      ] as Record<
        string,
        { status: string; uses: Record<string, { variants: Record<string, { webp: { url: string } }> }> }
      >
      expect(Object.keys(replacedMetadata)).toEqual([uploadedUrls[1]])
      expect(replacedMetadata[uploadedUrls[1]].status).toBe("ready")
      expect(
        replacedMetadata[uploadedUrls[1]].uses.productTile.variants["384"].webp
          .url,
      ).not.toBe(firstTileUrl)

      const storefrontLooks = await api.get("/store/looks", {
        headers: storeHeaders,
      })
      const storefrontLook = storefrontLooks.data.looks.find(
        (look: { id: string }) => look.id === lookId,
      )
      expect(
        storefrontLook.metadata[LUXE_MEDIA_METADATA_KEY][uploadedUrls[1]]
          .status,
      ).toBe("ready")
      expect(
        storefrontLook.metadata[LUXE_MEDIA_METADATA_KEY][uploadedUrls[1]]
          .uses.productTile.variants["384"].webp.url,
      ).toBe(
        replacedLookResponse.data.look.metadata[LUXE_MEDIA_METADATA_KEY][
          uploadedUrls[1]
        ].uses.productTile.variants["384"].webp.url,
      )
    })
  },
})
