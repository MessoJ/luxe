import fs from "node:fs"
import path from "node:path"
import sharp from "sharp"
import {
  rebuildUnifiedManifest,
  resolveFitPreviewLegacyRoot,
  resolveFitPreviewV2Root,
} from "./fit-preview-asset-pipeline"
import { slugifyFitSegment } from "./luxe-garment-3d"

export { resolveFitPreviewLegacyRoot as resolveFitPreviewPublicRoot }

export type FitPreviewAssetSequence = {
  colorSlug: string
  skinToneSlug: string
  sizeTier?: string
  framesReady: boolean
  frameUrls: string[]
}

export function scanFitPreviewAssets(
  productId: string,
  productSlug?: string | null,
): FitPreviewAssetSequence[] {
  const results: FitPreviewAssetSequence[] = []
  const legacyRoot = resolveFitPreviewLegacyRoot()
  const safeProd = path.basename(productId)
  const productDir = path.join(legacyRoot, safeProd)
  if (fs.existsSync(productDir)) {
    for (const colEntry of fs.readdirSync(productDir, { withFileTypes: true })) {
      if (!colEntry.isDirectory()) continue
      const colDir = path.join(productDir, colEntry.name)
      for (const skinEntry of fs.readdirSync(colDir, { withFileTypes: true })) {
        if (!skinEntry.isDirectory()) continue
        const skinDir = path.join(colDir, skinEntry.name)
        const framesReady = [0, 1, 2, 3, 4, 5, 6, 7].every((i) =>
          fs.existsSync(path.join(skinDir, `frame_${i}.webp`)),
        )
        if (!framesReady) continue
        results.push({
          colorSlug: colEntry.name,
          skinToneSlug: skinEntry.name,
          framesReady: true,
          frameUrls: [0, 1, 2, 3, 4, 5, 6, 7].map(
            (i) =>
              `/assets/fit-preview/${encodeURIComponent(safeProd)}/${encodeURIComponent(colEntry.name)}/${encodeURIComponent(skinEntry.name)}/frame_${i}.webp`,
          ),
        })
      }
    }
  }

  const slug = slugifyFitSegment(productSlug || productId)
  const v2VarDir = path.join(resolveFitPreviewV2Root(), "variants", slug)
  if (slug && fs.existsSync(v2VarDir)) {
    for (const colEntry of fs.readdirSync(v2VarDir, { withFileTypes: true })) {
      if (!colEntry.isDirectory()) continue
      const colDir = path.join(v2VarDir, colEntry.name)
      for (const tierEntry of fs.readdirSync(colDir, { withFileTypes: true })) {
        if (!tierEntry.isDirectory()) continue
        const tierDir = path.join(colDir, tierEntry.name)
        const framesReady = [0, 1, 2, 3, 4, 5, 6, 7].every((i) =>
          fs.existsSync(path.join(tierDir, `frame_${String(i).padStart(2, "0")}.webp`)),
        )
        if (!framesReady) continue
        results.push({
          colorSlug: colEntry.name,
          skinToneSlug: "warm-brown",
          sizeTier: tierEntry.name,
          framesReady: true,
          frameUrls: [0, 1, 2, 3, 4, 5, 6, 7].map(
            (i) =>
              `/fit-preview/variants/${encodeURIComponent(slug)}/${encodeURIComponent(colEntry.name)}/${encodeURIComponent(tierEntry.name)}/frame_${String(i).padStart(2, "0")}.webp`,
          ),
        })
      }
    }
  }
  return results
}

export function readFitPreviewFrameBuffer(input: {
  productId: string
  color: string
  skinTone: string
  frameIndex: number
}): Buffer | null {
  if (!Number.isInteger(input.frameIndex) || input.frameIndex < 0 || input.frameIndex > 7) {
    return null
  }
  const root = resolveFitPreviewLegacyRoot()
  const filePath = path.join(
    root,
    path.basename(input.productId),
    slugifyFitSegment(input.color),
    slugifyFitSegment(input.skinTone),
    `frame_${input.frameIndex}.webp`,
  )
  if (!fs.existsSync(filePath)) return null
  return fs.readFileSync(filePath)
}

export function rebuildFitPreviewManifest(): Record<string, Record<string, string[]>> {
  return rebuildUnifiedManifest().legacyAssets
}

export async function sliceFitPreviewSheet(input: {
  productId: string
  color: string
  skinTone: string
  imageBuffer: Buffer
  width?: number
  height?: number
}): Promise<FitPreviewAssetSequence> {
  const root = resolveFitPreviewLegacyRoot()
  const safeProd = path.basename(input.productId)
  const colorSlug = slugifyFitSegment(input.color)
  const skinSlug = slugifyFitSegment(input.skinTone || "warm-brown")
  if (!safeProd || !colorSlug || !skinSlug) {
    throw new Error("Invalid product, color, or skin tone identifier.")
  }

  const outDir = path.join(root, safeProd, colorSlug, skinSlug)
  fs.mkdirSync(outDir, { recursive: true })

  const width = input.width ?? 480
  const height = input.height ?? 600
  const meta = await sharp(input.imageBuffer).metadata()
  if (!meta.width || !meta.height) {
    throw new Error("Unable to read uploaded contact sheet image dimensions.")
  }

  const cellW = meta.width / 4
  const cellH = meta.height / 2
  const trimX = Math.round(cellW * 0.015)
  const trimY = Math.round(cellH * 0.015)

  for (let idx = 0; idx < 8; idx++) {
    const col = idx % 4
    const row = Math.floor(idx / 4)
    const left = Math.max(0, Math.round(col * cellW) + trimX)
    const top = Math.max(0, Math.round(row * cellH) + trimY)
    const extractW = Math.min(meta.width - left, Math.max(10, Math.round(cellW) - trimX * 2))
    const extractH = Math.min(meta.height - top, Math.max(10, Math.round(cellH) - trimY * 2))

    await sharp(input.imageBuffer)
      .extract({ left, top, width: extractW, height: extractH })
      .resize(width, height, { fit: "cover", position: "centre" })
      .webp({ quality: 88 })
      .toFile(path.join(outDir, `frame_${idx}.webp`))
  }

  rebuildUnifiedManifest()

  return {
    colorSlug,
    skinToneSlug: skinSlug,
    framesReady: true,
    frameUrls: [0, 1, 2, 3, 4, 5, 6, 7].map(
      (i) =>
        `/assets/fit-preview/${encodeURIComponent(safeProd)}/${encodeURIComponent(colorSlug)}/${encodeURIComponent(skinSlug)}/frame_${i}.webp`,
    ),
  }
}
