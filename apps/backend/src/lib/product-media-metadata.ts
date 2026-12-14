import { isDeepStrictEqual } from "node:util"
import type { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
} from "@medusajs/framework/utils"
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows"
import {
  getLuxeMediaService,
  mediaAssetMetadata,
  type MediaAssetRecord,
} from "./media-assets"
import { LUXE_MEDIA_METADATA_KEY } from "../modules/luxe-media/constants"
import { LUXE_LOOKS_MODULE } from "../modules/luxe-looks/constants"
import type LuxeLooksModuleService from "../modules/luxe-looks/service"
import { updateLookWithItemsWorkflow } from "../workflows/luxe-look-mutations"

type ProductMediaRow = {
  id: string
  thumbnail?: string | null
  metadata?: Record<string, unknown> | null
  images?: ({ url?: string | null } | null)[] | null
}

type ProductMediaSync = {
  promise: Promise<void>
  rerun: boolean
}

const productMediaSyncs = new Map<string, ProductMediaSync>()

function normalizeJsonValue(value: unknown): unknown {
  const serialized = JSON.stringify(value)
  return serialized === undefined ? undefined : JSON.parse(serialized)
}

export async function syncProductMediaMetadata(
  productId: string,
  container: MedusaContainer,
): Promise<void> {
  const existingSync = productMediaSyncs.get(productId)
  if (existingSync) {
    existingSync.rerun = true
    return
  }

  const sync: ProductMediaSync = {
    promise: Promise.resolve(),
    rerun: false,
  }
  sync.promise = (async () => {
    do {
      sync.rerun = false
      await syncProductMediaMetadataOnce(productId, container)
    } while (sync.rerun)
  })().finally(() => {
    if (productMediaSyncs.get(productId) === sync) {
      productMediaSyncs.delete(productId)
    }
  })
  productMediaSyncs.set(productId, sync)
  await sync.promise
}

async function syncProductMediaMetadataOnce(
  productId: string,
  container: MedusaContainer,
): Promise<void> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const service = getLuxeMediaService(container)
  const { data } = await query.graph({
    entity: "product",
    fields: ["id", "thumbnail", "metadata", "images.url"],
    filters: { id: productId },
  })
  const product = (data as ProductMediaRow[])[0]
  if (!product) {
    return
  }

  const imageUrls = Array.from(
    new Set(
      [product.thumbnail, ...(product.images ?? []).map((image) => image?.url)]
        .filter((url): url is string => Boolean(url)),
    ),
  )

  const assets = imageUrls.length
    ? ((await service.listMediaAssets({
        original_url: imageUrls,
      })) as MediaAssetRecord[])
    : []
  const assetsByUrl = new Map(assets.map((asset) => [asset.original_url, asset]))
  const existingLinks = await service.listMediaAssetLinks({
    product_id: product.id,
  })
  const existingUrls = new Set(existingLinks.map((link) => link.original_url))
  const activeUrls = new Set(imageUrls)
  const linksToCreate = imageUrls.flatMap((originalUrl) => {
    const asset = assetsByUrl.get(originalUrl)
    if (!asset || existingUrls.has(originalUrl)) {
      return []
    }
    return [
      {
        media_asset_id: asset.id,
        product_id: product.id,
        original_url: originalUrl,
      },
    ]
  })

  if (linksToCreate.length) {
    await service.createMediaAssetLinks(linksToCreate)
  }

  const linksToDelete = existingLinks
    .filter((link) => !activeUrls.has(link.original_url))
    .map((link) => link.id)
  if (linksToDelete.length) {
    await service.deleteMediaAssetLinks(linksToDelete)
  }

  const mediaMetadata = Object.fromEntries(
    assets.map((asset) => [asset.original_url, mediaAssetMetadata(asset)]),
  )
  const currentMetadata =
    product.metadata?.[LUXE_MEDIA_METADATA_KEY] ?? null
  if (
    isDeepStrictEqual(
      normalizeJsonValue(currentMetadata),
      normalizeJsonValue(mediaMetadata),
    )
  ) {
    return
  }

  await updateProductsWorkflow(container).run({
    input: {
      products: [
        {
          id: product.id,
          metadata: {
            ...(product.metadata ?? {}),
            [LUXE_MEDIA_METADATA_KEY]: mediaMetadata,
          },
        },
      ],
    },
  })
}

export async function syncLinkedLooksForMediaAsset(
  assetId: string,
  container: MedusaContainer,
): Promise<void> {
  const mediaService = getLuxeMediaService(container)
  const asset = (await mediaService.retrieveMediaAsset(
    assetId,
  )) as MediaAssetRecord
  const looksService = container.resolve<LuxeLooksModuleService>(
    LUXE_LOOKS_MODULE,
  )
  const looks = await looksService.listLooks({
    hero_image_url: asset.original_url,
  })

  for (const look of looks) {
    const currentAssets = look.metadata?.[LUXE_MEDIA_METADATA_KEY]
    const currentMetadata =
      typeof currentAssets === "object" &&
      currentAssets !== null &&
      !Array.isArray(currentAssets)
        ? (currentAssets as Record<string, unknown>)
        : {}
    const metadata = {
      ...(look.metadata ?? {}),
      [LUXE_MEDIA_METADATA_KEY]: {
        ...currentMetadata,
        [asset.original_url]: mediaAssetMetadata(asset),
      },
    }

    await updateLookWithItemsWorkflow(container).run({
      input: { id: look.id, updates: { metadata } },
    })
  }
}

export async function syncLinkedProductsForMediaAsset(
  assetId: string,
  container: MedusaContainer,
): Promise<void> {
  const service = getLuxeMediaService(container)
  const links = await service.listMediaAssetLinks({
    media_asset_id: assetId,
  })
  const productIds = Array.from(new Set(links.map((link) => link.product_id)))
  for (const productId of productIds) {
    await syncProductMediaMetadata(productId, container)
  }
}
