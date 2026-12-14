import { readFile } from "node:fs/promises"
import { resolve } from "node:path"
import type { ExecArgs } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import {
  updateProductsWorkflow,
  updateStoresWorkflow,
  uploadFilesWorkflow,
} from "@medusajs/medusa/core-flows"
import { LUXE_CATALOG } from "../data/luxe-catalog"
import {
  getLuxeMediaService,
  registerMediaAsset,
  type MediaAssetRecord,
} from "../lib/media-assets"
import { processMediaAsset } from "../lib/media-asset-processing"
import { syncProductMediaMetadata } from "../lib/product-media-metadata"
import type { StoredMediaUse } from "../lib/media-variants"

const SEED_SOURCE = "owner-approved-phase-1"

type ProductMediaRow = {
  id: string
  handle: string
  metadata?: Record<string, unknown> | null
  thumbnail?: string | null
  images?: ({ url?: string | null } | null)[] | null
}

type ProductUpdate = {
  id: string
  thumbnail: string
  images: { url: string }[]
}

function isRasterImageUrl(value: string): boolean {
  return /\.(?:avif|gif|jpe?g|png|tiff?|webp)(?:$|[?#])/i.test(value)
}

function mimeTypeForUrl(value: string): string {
  const extension = new URL(value, "https://luxe.invalid")
    .pathname.split(".")
    .pop()
    ?.toLowerCase()
  const mimeTypes: Record<string, string> = {
    avif: "image/avif",
    gif: "image/gif",
    jpeg: "image/jpeg",
    jpg: "image/jpeg",
    png: "image/png",
    tif: "image/tiff",
    tiff: "image/tiff",
    webp: "image/webp",
  }
  const mimeType = extension ? mimeTypes[extension] : undefined
  if (!mimeType) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Unsupported seed media URL: ${value}`,
    )
  }
  return mimeType
}

async function processOrWaitForReady(
  assetId: string,
  container: ExecArgs["container"],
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

  const deadline = Date.now() + 10 * 60 * 1000
  while (Date.now() < deadline) {
    asset = (await service.retrieveMediaAsset(assetId)) as MediaAssetRecord
    if (asset.status === "ready") {
      return asset
    }
    if (asset.status === "failed") {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        `Media processing failed for ${asset.filename}: ${
          asset.error ?? "no error details"
        }`,
      )
    }
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }

  throw new MedusaError(
    MedusaError.Types.UNEXPECTED_STATE,
    `Timed out waiting for media asset ${assetId} to be ready.`,
  )
}

async function getMaster(
  originalUrl: string,
  filename: string,
  container: ExecArgs["container"],
): Promise<{ url: string; bytes: number }> {
  const response = await fetch(originalUrl, {
    signal: AbortSignal.timeout(30_000),
    redirect: "error",
  })

  if (response.ok) {
    return {
      url: originalUrl,
      bytes: (await response.arrayBuffer()).byteLength,
    }
  }
  if (response.status !== 404) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `Could not read seed media ${originalUrl}: HTTP ${response.status}`,
    )
  }

  const content = await readFile(
    resolve(process.cwd(), "../../assets/seed-media", filename),
  )
  const { result } = await uploadFilesWorkflow(container).run({
    input: {
      files: [
        {
          filename,
          mimeType: mimeTypeForUrl(filename),
          content: content.toString("base64"),
          access: "public",
        },
      ],
    },
  })
  const uploaded = result[0]
  if (!uploaded?.url) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `File Module did not return a URL for "${filename}".`,
    )
  }

  return { url: uploaded.url, bytes: content.byteLength }
}

export default async function reprocessLuxeMedia({
  container,
}: ExecArgs): Promise<void> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const service = getLuxeMediaService(container)
  const { data } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "thumbnail", "images.url", "metadata"],
  })
  const allProducts = data as ProductMediaRow[]
  const products = allProducts.filter(
    (product) => product.metadata?.seed_source === SEED_SOURCE,
  )
  if (products.length !== LUXE_CATALOG.length) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `Expected ${LUXE_CATALOG.length} owner-approved seed products; found ${products.length}.`,
    )
  }

  const seedImages = new Map(
    LUXE_CATALOG.map((product) => [product.handle, product.image]),
  )
  const sourceFilenameByUrl = new Map<string, string>()
  for (const product of products) {
    const filename = seedImages.get(product.handle)
    if (!filename) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `No approved seed image for product ${product.handle}.`,
      )
    }
    for (const url of new Set([
      product.thumbnail,
      ...(product.images ?? []).map((image) => image?.url),
    ])) {
      if (!url || !isRasterImageUrl(url)) {
        continue
      }
      const previousFilename = sourceFilenameByUrl.get(url)
      if (previousFilename && previousFilename !== filename) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          `Seed URL ${url} maps to both ${previousFilename} and ${filename}.`,
        )
      }
      sourceFilenameByUrl.set(url, filename)
    }
  }

  const replacements = new Map<string, string>()
  const masters = new Map<string, { bytes: number; filename: string }>()
  for (const [originalUrl, filename] of sourceFilenameByUrl) {
    const master = await getMaster(originalUrl, filename, container)
    replacements.set(originalUrl, master.url)
    masters.set(master.url, { bytes: master.bytes, filename })
    if (master.url !== originalUrl) {
      await registerMediaAsset(service, {
        originalUrl: master.url,
        filename,
        mimeType: mimeTypeForUrl(filename),
      })
    }
  }

  const updates: ProductUpdate[] = products.flatMap((product) => {
    const imageUrls = Array.from(
      new Set(
        (product.images ?? [])
          .map((image) => image?.url)
          .filter((url): url is string => Boolean(url))
          .map((url) => replacements.get(url) ?? url),
      ),
    )
    const thumbnail = product.thumbnail
      ? replacements.get(product.thumbnail) ?? product.thumbnail
      : imageUrls[0]
    return thumbnail
      ? [{ id: product.id, thumbnail, images: imageUrls.map((url) => ({ url })) }]
      : []
  })

  if (updates.some((update) => {
    const product = products.find((candidate) => candidate.id === update.id)
    return (
      product?.thumbnail !== update.thumbnail ||
      JSON.stringify(product.images?.map((image) => image?.url) ?? []) !==
        JSON.stringify(update.images.map((image) => image.url))
    )
  })) {
    await updateProductsWorkflow(container).run({
      input: { products: updates },
    })
  }

  const { data: stores } = await query.graph({
    entity: "store",
    fields: ["id", "metadata"],
  })
  const store = stores[0] as
    | { id: string; metadata?: Record<string, unknown> | null }
    | undefined
  if (!store) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Cannot update seed media URLs: Medusa store was not found.",
    )
  }

  const storeMetadata = store.metadata ?? {}
  const previousSeedAssets =
    (storeMetadata.luxe_seed_assets as Record<string, string> | undefined) ?? {}
  const nextSeedAssets = { ...previousSeedAssets }
  for (const [originalUrl, newUrl] of replacements) {
    if (newUrl !== originalUrl) {
      const filename = sourceFilenameByUrl.get(originalUrl)
      if (filename) {
        nextSeedAssets[filename] = newUrl
      }
    }
  }
  if (JSON.stringify(previousSeedAssets) !== JSON.stringify(nextSeedAssets)) {
    await updateStoresWorkflow(container).run({
      input: {
        selector: { id: store.id },
        update: {
          metadata: {
            ...storeMetadata,
            luxe_seed_assets: nextSeedAssets,
          },
        },
      },
    })
  }

  const assets: MediaAssetRecord[] = []
  for (const originalUrl of masters.keys()) {
    assets.push(
      await registerMediaAsset(service, {
        originalUrl,
        filename: masters.get(originalUrl)!.filename,
        mimeType: mimeTypeForUrl(masters.get(originalUrl)!.filename),
      }),
    )
  }

  for (const product of products) {
    await syncProductMediaMetadata(product.id, container)
  }

  for (const asset of assets) {
    const processed = await processOrWaitForReady(asset.id, container)
    const uses = JSON.parse(processed.variants_json) as Record<
      string,
      StoredMediaUse
    >
    const variants = Object.entries(uses).flatMap(([use, entry]) =>
      Object.entries(entry.variants).flatMap(([width, formats]) =>
        (["webp", "avif"] as const).map((format) => ({
          use,
          width: Number(width),
          format,
          url: formats[format].url,
          widthActual: formats[format].width,
          heightActual: formats[format].height,
          bytes: formats[format].sizeBytes,
        })),
      ),
    )

    logger.info(
      JSON.stringify({
        filename: asset.filename,
        originalUrl: asset.original_url,
        originalBytes: masters.get(asset.original_url)?.bytes,
        originalWidth: processed.original_width,
        originalHeight: processed.original_height,
        variants,
      }),
    )
  }
}
