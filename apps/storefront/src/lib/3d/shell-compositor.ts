import {
  SKIN_TONES,
  type FitPreviewCategory,
  type FitPreviewSizeTier,
  type FitPreviewSkinTone,
} from "./garment-config.ts"

type LoadedSilhouetteAngle = {
  width: number
  height: number
  base: Uint8ClampedArray
  skin: Uint8ClampedArray
  upper: Uint8ClampedArray | null
  lower: Uint8ClampedArray | null
}

const silhouettePixelCache = new Map<string, Promise<LoadedSilhouetteAngle>>()
const composedFrameCache = new Map<string, string>()
const MAX_COMPOSED_CACHE = 96

function clampByte(value: number): number {
  return value < 0 ? 0 : value > 255 ? 255 : value
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim()
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16)
    const g = parseInt(clean[1] + clean[1], 16)
    const b = parseInt(clean[2] + clean[2], 16)
    return [Number.isFinite(r) ? r : 180, Number.isFinite(g) ? g : 180, Number.isFinite(b) ? b : 180]
  }
  const n = parseInt(clean.slice(0, 6), 16)
  if (!Number.isFinite(n)) return [180, 180, 180]
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

async function fetchImagePixels(
  url: string,
): Promise<{ width: number; height: number; data: Uint8ClampedArray }> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = "anonymous"
    img.onload = () => {
      const w = img.naturalWidth || 480
      const h = img.naturalHeight || 600
      const canvas = document.createElement("canvas")
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext("2d", { willReadFrequently: true })
      if (!ctx) {
        reject(new Error("2D canvas context unavailable"))
        return
      }
      ctx.drawImage(img, 0, 0, w, h)
      const imgData = ctx.getImageData(0, 0, w, h)
      resolve({ width: w, height: h, data: imgData.data })
    }
    img.onerror = () => reject(new Error(`Failed loading fit-preview asset: ${url}`))
    img.src = url
  })
}

function extractMaskChannel(rgba: Uint8ClampedArray): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rgba.length / 4)
  for (let i = 0, p = 0; i < out.length; i++, p += 4) {
    out[i] = rgba[p]
  }
  return out
}

function loadSilhouetteAngle(
  silhouetteId: string,
  sizeTier: FitPreviewSizeTier,
  angleIndex: number,
): Promise<LoadedSilhouetteAngle> {
  const cacheKey = `${silhouetteId}:${sizeTier}:${angleIndex}`
  const existing = silhouettePixelCache.get(cacheKey)
  if (existing) return existing

  const pad = String(angleIndex).padStart(2, "0")
  const dir = `/fit-preview/silhouettes/${encodeURIComponent(silhouetteId)}/${encodeURIComponent(sizeTier)}`
  const baseUrl = `${dir}/frame_${pad}.webp`
  const skinUrl = `${dir}/skin_mask_${pad}.png`
  const upUrl = `${dir}/upper_mask_${pad}.png`
  const loUrl = `${dir}/lower_mask_${pad}.png`

  const promise = Promise.all([
    fetchImagePixels(baseUrl),
    fetchImagePixels(skinUrl),
    fetchImagePixels(upUrl).catch(() => null),
    fetchImagePixels(loUrl).catch(() => null),
  ]).then(([base, skin, up, lo]) => ({
    width: base.width,
    height: base.height,
    base: base.data,
    skin: extractMaskChannel(skin.data),
    upper: up ? extractMaskChannel(up.data) : null,
    lower: lo ? extractMaskChannel(lo.data) : null,
  }))

  silhouettePixelCache.set(cacheKey, promise)
  return promise
}

function tintNeutralGarmentPixel(
  r: number,
  g: number,
  b: number,
  targetRgb: [number, number, number],
  maskAlpha: number,
  baseLum: number,
): [number, number, number] {
  const m = maskAlpha / 255
  const [tr0, tg0, tb0] = targetRgb
  const targetLum = (0.299 * tr0 + 0.587 * tg0 + 0.114 * tb0) / 255
  // Neutral #E2E2E2 base garment sits around ~0.74 luminance with soft highlights (>0.84) and folds (~0.45).
  // Preserve fabric curvature, seams & subtle specular sheen for dark colors (Black, Espresso, Burgundy) instead of crushing flat.
  const shade = Math.max(0.32, Math.min(1.24, baseLum / 0.74))
  const lit = Math.max(0, Math.min(1, (baseLum - 0.18) / 0.7))
  const darkness = Math.max(0, 1 - targetLum / 0.3)
  const darkLift =
    darkness * (Math.pow(lit, 1.45) * 44 + Math.pow(lit, 3.0) * 28 + 8 * lit)
  const specularBoost =
    (baseLum > 0.86 ? (baseLum - 0.86) * 140 : 0) + darkLift
  const tr = clampByte(tr0 * shade + specularBoost)
  const tg = clampByte(tg0 * shade + specularBoost)
  const tb = clampByte(tb0 * shade + specularBoost)
  return [
    r + (tr - r) * m,
    g + (tg - g) * m,
    b + (tb - b) * m,
  ]
}

export async function renderNeutralSilhouetteFrame(input: {
  silhouetteId: string
  category: FitPreviewCategory
  bodySize: FitPreviewSizeTier
  skinTone: FitPreviewSkinTone
  angleIndex: number
  upperColorHex: string | null
  lowerColorHex: string | null
}): Promise<string> {
  const {
    silhouetteId,
    category,
    bodySize,
    skinTone,
    angleIndex,
    upperColorHex,
    lowerColorHex,
  } = input

  const key = [
    silhouetteId,
    category,
    bodySize,
    skinTone,
    angleIndex,
    upperColorHex ?? "default",
    lowerColorHex ?? "default",
  ].join("|")

  const cached = composedFrameCache.get(key)
  if (cached) return cached

  const shell = await loadSilhouetteAngle(silhouetteId, bodySize, angleIndex)
  const toneMeta = SKIN_TONES.find((t) => t.key === skinTone) ?? SKIN_TONES[0]
  const [sr, sg, sb] = toneMeta.rgbShift

  const upRgb = upperColorHex ? hexToRgb(upperColorHex) : null
  const loRgb = lowerColorHex ? hexToRgb(lowerColorHex) : null

  const out = new Uint8ClampedArray(shell.base)
  const { width, height, base, skin, upper, lower } = shell
  const totalPixels = width * height

  for (let i = 0; i < totalPixels; i++) {
    const p = i * 4
    const br = base[p]
    const bg = base[p + 1]
    const bb = base[p + 2]

    let r = br
    let g = bg
    let b = bb

    const sk = skin[i] / 255
    if (sk > 0.02) {
      r = clampByte(r + (r * sr - r) * sk)
      g = clampByte(g + (g * sg - g) * sk)
      b = clampByte(b + (b * sb - b) * sk)
    }

    const baseLum = (0.299 * br + 0.587 * bg + 0.114 * bb) / 255

    if (upRgb && upper && upper[i] > 4) {
      ;[r, g, b] = tintNeutralGarmentPixel(r, g, b, upRgb, upper[i], baseLum)
    }

    if (loRgb && lower && lower[i] > 4) {
      ;[r, g, b] = tintNeutralGarmentPixel(r, g, b, loRgb, lower[i], baseLum)
    }

    out[p] = clampByte(Math.round(r))
    out[p + 1] = clampByte(Math.round(g))
    out[p + 2] = clampByte(Math.round(b))
    out[p + 3] = 255
  }

  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext("2d")
  if (!ctx) {
    throw new Error("Unable to get 2D canvas context")
  }
  ctx.putImageData(new ImageData(out, width, height), 0, 0)
  const dataUrl = await encodeCanvasToWebpDataUrl(canvas)

  if (composedFrameCache.size >= MAX_COMPOSED_CACHE) {
    const oldestKey = composedFrameCache.keys().next().value
    if (oldestKey) composedFrameCache.delete(oldestKey)
  }
  composedFrameCache.set(key, dataUrl)
  return dataUrl
}

async function encodeCanvasToWebpDataUrl(
  canvas: HTMLCanvasElement,
): Promise<string> {
  if (typeof canvas.toBlob === "function") {
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((result) => resolve(result), "image/webp", 0.91)
    })
    if (blob && typeof FileReader !== "undefined") {
      return await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result ?? ""))
        reader.onerror = () => reject(reader.error ?? new Error("FileReader failed"))
        reader.readAsDataURL(blob)
      })
    }
  }
  return canvas.toDataURL("image/webp", 0.91)
}
