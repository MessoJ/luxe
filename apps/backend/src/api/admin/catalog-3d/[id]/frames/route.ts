import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import {
  buildFitPreviewPromptSpec,
  sliceAndRegisterContactSheet,
} from "../../../../../lib/fit-preview-asset-pipeline"
import {
  readFitPreviewFrameBuffer,
  scanFitPreviewAssets,
  sliceFitPreviewSheet,
} from "../../../../../lib/luxe-fit-preview-fs"
import {
  FIT_SIZE_TIERS,
  resolveProductGarment3d,
} from "../../../../../lib/luxe-garment-3d"
import { revalidateStorefrontContentBlocks } from "../../../../../workflows/luxe-content-blocks"

const UploadSheetSchema = z.object({
  color: z.string().trim().min(1).max(60),
  skin_tone: z.string().trim().min(1).max(40).default("Warm Brown"),
  size_tier: z.enum(FIT_SIZE_TIERS).default("m"),
  sheet_data_url: z.string().min(20),
})

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const id = req.params.id
  if (!id) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Product id is required.")
  }

  const color = typeof req.query.color === "string" ? req.query.color : undefined
  const skinTone =
    typeof req.query.skinTone === "string" ? req.query.skinTone : "warm-brown"
  const frameRaw = typeof req.query.frame === "string" ? Number(req.query.frame) : NaN

  if (color && Number.isInteger(frameRaw)) {
    const buffer = readFitPreviewFrameBuffer({
      productId: id,
      color,
      skinTone,
      frameIndex: frameRaw,
    })
    if (!buffer) {
      res.status(404).json({ message: "Fit preview frame not found." })
      return
    }
    res.setHeader("Content-Type", "image/webp")
    res.setHeader("Cache-Control", "public, max-age=3600")
    res.send(buffer)
    return
  }

  res.json({
    product_id: id,
    sequences: scanFitPreviewAssets(id),
  })
}

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const id = req.params.id
  if (!id) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Product id is required.")
  }

  const parsed = UploadSheetSchema.safeParse(req.body)
  if (!parsed.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, parsed.error.message)
  }

  const productModule = req.scope.resolve(Modules.PRODUCT)
  const product = await productModule.retrieveProduct(id)
  if (!product) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, `Product "${id}" not found.`)
  }

  const match = parsed.data.sheet_data_url.match(/^data:image\/[a-zA-Z0-9.+-]+;base64,(.+)$/)
  if (!match) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Expected a base64 image data URL for sheet_data_url.",
    )
  }

  const buffer = Buffer.from(match[1], "base64")
  if (buffer.length > 20 * 1024 * 1024) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Contact sheet exceeds 20 MB maximum size.",
    )
  }

  const resolvedConfig = resolveProductGarment3d(product)
  const [sequence, registeredVariant] = await Promise.all([
    sliceFitPreviewSheet({
      productId: id,
      color: parsed.data.color,
      skinTone: parsed.data.skin_tone,
      imageBuffer: buffer,
    }),
    sliceAndRegisterContactSheet({
      productSlug: product.handle ?? id,
      color: parsed.data.color,
      sizeTier: parsed.data.size_tier,
      imageBuffer: buffer,
    }),
  ])

  const promptSpec = buildFitPreviewPromptSpec({
    title: product.title ?? product.handle ?? id,
    fitSilhouette: resolvedConfig.fit_silhouette,
    color: parsed.data.color,
    skinTone: parsed.data.skin_tone,
    fabric: resolvedConfig.fabric,
  })

  await revalidateStorefrontContentBlocks(["storefront"])

  res.status(201).json({
    product_id: id,
    sequence,
    variant_sequence: registeredVariant,
    prompt_spec: promptSpec,
    sequences: scanFitPreviewAssets(id, product.handle),
  })
}
