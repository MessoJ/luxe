import { createHash } from "node:crypto"
import sharp from "sharp"
import type { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"
import { uploadFilesWorkflow } from "@medusajs/medusa/core-flows"
import { getLuxeMediaService, type MediaAssetRecord } from "./media-assets"
import {
  MEDIA_USE_CONFIG,
  type MediaFormat,
  type MediaUse,
  type StoredMediaVariant,
  type StoredMediaUse,
} from "./media-variants"
import {
  syncLinkedLooksForMediaAsset,
  syncLinkedProductsForMediaAsset,
} from "./product-media-metadata"

type GeneratedVariant = {
  filename: string
  mimeType: string
  content: Buffer
  use: MediaUse
  width: number
  format: MediaFormat
  imageWidth: number
  imageHeight: number
}

async function mapWithConcurrency<Input, Output>(
  inputs: Input[],
  concurrency: number,
  mapper: (input: Input) => Promise<Output>,
): Promise<Output[]> {
  const outputs = new Array<Output>(inputs.length)
  let nextIndex = 0

  await Promise.all(
    Array.from(
      { length: Math.min(concurrency, inputs.length) },
      async () => {
        while (nextIndex < inputs.length) {
          const index = nextIndex++
          outputs[index] = await mapper(inputs[index])
        }
      },
    ),
  )

  return outputs
}

function assertSafeSourceUrl(sourceUrl: string): URL {
  let url: URL
  try {
    url = new URL(sourceUrl)
  } catch {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "The media source URL is invalid.",
    )
  }

  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password
  ) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "The media source must be a public HTTP or HTTPS URL.",
    )
  }

  return url
}

async function readOriginal(asset: MediaAssetRecord): Promise<Buffer> {
  const sourceUrl = assertSafeSourceUrl(asset.original_url)
  const response = await fetch(sourceUrl, {
    signal: AbortSignal.timeout(30_000),
    redirect: "error",
  })

  if (!response.ok) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `The configured file provider returned HTTP ${response.status} for the original media.`,
    )
  }

  return Buffer.from(await response.arrayBuffer())
}

async function encodeVariant(
  source: sharp.Sharp,
  assetId: string,
  use: MediaUse,
  width: number,
  format: MediaFormat,
): Promise<GeneratedVariant> {
  const output = source.clone()
  const resized =
    use === "socialShare"
      ? output.resize(width, MEDIA_USE_CONFIG.socialShare.height, {
          fit: "contain",
          background: "#F7F5F2",
        })
      : output.resize({
          width,
          fit: "inside",
          withoutEnlargement: true,
        })

  const result =
    format === "webp"
      ? await resized.webp({ quality: 92, effort: 4 }).toBuffer({
          resolveWithObject: true,
        })
      : await resized.avif({ quality: 90, effort: 3 }).toBuffer({
          resolveWithObject: true,
        })

  return {
    filename: `${assetId}-${use}-${width}.${format}`,
    mimeType: `image/${format}`,
    content: result.data,
    use,
    width,
    format,
    imageWidth: result.info.width,
    imageHeight: result.info.height,
  }
}

async function generateVariants(
  original: Buffer,
  assetId: string,
): Promise<{
  variants: GeneratedVariant[]
  blurDataURL: string
  sourceWidth: number
  sourceHeight: number
  sha256: string
}> {
  const source = sharp(original, {
    failOn: "error",
    limitInputPixels: 100_000_000,
  })
  const metadata = await source.metadata()

  if (!metadata.width || !metadata.height || !metadata.format) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "The uploaded file is not a supported raster image.",
    )
  }

  const blur = await source
    .clone()
    .resize({ width: 32, withoutEnlargement: true })
    .webp({ quality: 30, effort: 1 })
    .toBuffer()
  const variants = await mapWithConcurrency(
    (Object.keys(MEDIA_USE_CONFIG) as MediaUse[]).flatMap((use) =>
      MEDIA_USE_CONFIG[use].widths.flatMap((width) =>
        (["webp", "avif"] as const).map((format) => ({ use, width, format })),
      ),
    ),
    3,
    ({ use, width, format }) =>
      encodeVariant(source, assetId, use, width, format),
  )

  return {
    variants,
    blurDataURL: `data:image/webp;base64,${blur.toString("base64")}`,
    sourceWidth: metadata.width,
    sourceHeight: metadata.height,
    sha256: createHash("sha256").update(original).digest("hex"),
  }
}

export async function processMediaAsset(
  assetId: string,
  container: MedusaContainer,
): Promise<MediaAssetRecord> {
  const service = getLuxeMediaService(container)
  const asset = (await service.retrieveMediaAsset(
    assetId,
  )) as MediaAssetRecord

  if (asset.status === "processing") {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Media processing is already in progress.",
    )
  }

  await service.updateMediaAssets([
    {
      id: asset.id,
      status: "processing",
      error: null,
      attempts: asset.attempts + 1,
    },
  ])

  try {
    const original = await readOriginal(asset)
    const built = await generateVariants(original, asset.id)
    const generated = built.variants
    const { result } = await uploadFilesWorkflow(container).run({
      input: {
        files: generated.map((variant) => ({
          filename: variant.filename,
          mimeType: variant.mimeType,
          content: variant.content.toString("base64"),
          access: "public" as const,
        })),
      },
    })

    if (result.length !== generated.length) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "The File Module returned an incomplete set of media variants.",
      )
    }

    const uses: Partial<Record<MediaUse, StoredMediaUse>> = {}
    generated.forEach((variant, index) => {
      const file = result[index]
      if (!file?.url) {
        throw new MedusaError(
          MedusaError.Types.UNEXPECTED_STATE,
          `The File Module did not return a URL for ${variant.filename}.`,
        )
      }

      const stored: StoredMediaVariant = {
        url: file.url,
        width: variant.imageWidth,
        height: variant.imageHeight,
        format: variant.format,
        sizeBytes: variant.content.length,
      }
      const use = (uses[variant.use] ??= {
        sizes: MEDIA_USE_CONFIG[variant.use].sizes,
        variants: {},
      })
      const size = (use.variants[String(variant.width)] ??= {
        webp: {} as StoredMediaVariant,
        avif: {} as StoredMediaVariant,
      })
      if (variant.format === "webp") {
        size.webp = stored
      } else {
        size.avif = stored
      }
    })

    const [updated] = await service.updateMediaAssets([
      {
        id: asset.id,
        status: "ready",
        original_width: built.sourceWidth,
        original_height: built.sourceHeight,
        sha256: built.sha256,
        variants_json: JSON.stringify(uses),
        blur_data_url: built.blurDataURL,
        error: null,
      },
    ])
    await syncLinkedProductsForMediaAsset(asset.id, container)
    await syncLinkedLooksForMediaAsset(asset.id, container)
    return updated as MediaAssetRecord
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Media processing failed."
    await service.updateMediaAssets([
      {
        id: asset.id,
        status: "failed",
        error: message.slice(0, 1000),
      },
    ])
    throw error
  }
}
