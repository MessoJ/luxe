#!/usr/bin/env node
/**
 * Extracts canonical unbroken 8-angle photorealistic fit-preview assets from
 * Sheet A (`luxe_lace_grey_lingerie_360_grid_1796971956330.jpg`):
 *
 * 1) `/fit-preview/silhouettes/seamless_set/{xs-s,m,l-xl,xxl}/`:
 *    - Unbroken `frame_00..07.webp` (480x600, collarbones to upper thighs, arms intact)
 *    - Feathered neutral-light-grey garment masks (`upper_mask_00..07.png`, `lower_mask_00..07.png`)
 *    - Feathered warm skin mask (`skin_mask_00..07.png`)
 * 2) `/fit-preview/shells/{xs-s,m,l-xl,xxl}/{warm-brown,deep,tan,fair}/frame_00..07.webp`
 * 3) Updates unified `public/fit-preview/manifest.json` + TS manifest.
 */
import fs from "node:fs"
import path from "node:path"
import { createRequire } from "node:module"

const require = createRequire(import.meta.url)
const sharp = require(
  path.resolve(process.cwd(), "apps/backend/node_modules/sharp"),
)

const SHEET_A_PATH =
  "/home/fmeso/.gemini/antigravity/brain/cd333252-3a16-4965-b182-a02bb86c9429/luxe_lace_grey_lingerie_360_grid_1796971956330.jpg"
const SHEET_C_BOYSHORT_PATH =
  "/home/fmeso/.gemini/antigravity/brain/cd333252-3a16-4965-b182-a02bb86c9429/boyshorts_turntable_4x2_1797010439135.jpg"
const SHEET_E2_TARTAN_PATH =
  "/home/fmeso/.gemini/antigravity/brain/cd333252-3a16-4965-b182-a02bb86c9429/crimson_tartan_pajama_turntable_4x2_1797010440945.jpg"
const SHEET_E1_SATIN_PAJAMA_PATH =
  "/home/fmeso/.gemini/antigravity/brain/cd333252-3a16-4965-b182-a02bb86c9429/satin_pajama_turntable_grid_1797062819573.jpg"
const CHECK_DIR =
  "/home/fmeso/.gemini/antigravity/brain/cd333252-3a16-4965-b182-a02bb86c9429/scratch/fit-v4-check"
const CHECK_V5_DIR =
  "/home/fmeso/.gemini/antigravity/brain/cd333252-3a16-4965-b182-a02bb86c9429/scratch/fit-v5-check"
const INBOX_ROOT = path.resolve(process.cwd(), "assets-inbox")

function findInboxAsset(subdir, baseName) {
  for (const ext of [".jpg", ".jpeg", ".png", ".webp"]) {
    const candidate = path.join(INBOX_ROOT, subdir, `${baseName}${ext}`)
    if (fs.existsSync(candidate)) return candidate
  }
  return null
}

const V2_ROOT = path.resolve(process.cwd(), "apps/storefront/public/fit-preview")
const LEGACY_ROOT = path.resolve(
  process.cwd(),
  "apps/storefront/public/assets/fit-preview",
)
const MANIFEST_TS_PATH = path.resolve(
  process.cwd(),
  "apps/storefront/src/lib/fit-preview-manifest.generated.ts",
)

const OUT_W = 480
const OUT_H = 600
// Map canonical clockwise angles (0, 45, 90, 135, 180, 225, 270, 315) to Sheet A grid indices
const CANONICAL_CELL_MAP = [0, 7, 6, 5, 4, 3, 2, 1]

const SIZE_TIERS = {
  "xs-s": { shoulderScaleX: 0.94, waistScaleX: 0.90, hipScaleX: 0.90 },
  m: { shoulderScaleX: 1.0, waistScaleX: 1.0, hipScaleX: 1.0 },
  "l-xl": { shoulderScaleX: 1.05, waistScaleX: 1.09, hipScaleX: 1.11 },
  xxl: { shoulderScaleX: 1.09, waistScaleX: 1.17, hipScaleX: 1.19 },
}

const SKIN_TONES = {
  "warm-brown": [1.0, 1.0, 1.0],
  deep: [0.66, 0.63, 0.64],
  tan: [1.11, 1.07, 1.01],
  fair: [1.19, 1.2, 1.26],
}

function clamp(v, lo = 0, hi = 255) {
  return v < lo ? lo : v > hi ? hi : v
}

function lerp(a, b, t) {
  return a + (b - a) * t
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

async function extractCanonicalCells(
  gridPath,
  {
    cellMap = CANONICAL_CELL_MAP,
    trimTopPct = 0.095,
    trimBottomPct = 0.008,
    trimSidePx = 6,
  } = {},
) {
  const meta = await sharp(gridPath).metadata()
  const cellW = Math.floor(meta.width / 4)
  const cellH = Math.floor(meta.height / 2)

  const trimTop = Math.round(cellH * trimTopPct)
  const trimBottom = Math.round(cellH * trimBottomPct)

  const cells = []
  for (let angleIdx = 0; angleIdx < 8; angleIdx++) {
    const gridIdx = cellMap[angleIdx]
    const col = gridIdx % 4
    const row = Math.floor(gridIdx / 4)

    const left = col * cellW + trimSidePx
    const top = row * cellH + trimTop
    const width = cellW - trimSidePx * 2
    const height = cellH - trimTop - trimBottom

    const buf = await sharp(gridPath)
      .extract({ left, top, width, height })
      .resize(OUT_W, OUT_H, { fit: "cover", position: "centre" })
      .removeAlpha()
      .raw()
      .toBuffer()

    cells.push(buf)
  }
  return cells
}

function keepGarmentComponents(src, width, height, minSize) {
  const n = src.length
  const out = new Uint8Array(n)
  const seen = new Uint8Array(n)
  const stack = []

  for (let i = 0; i < n; i++) {
    if (src[i] < 48 || seen[i]) continue
    const comp = []
    let sumX = 0
    let sumY = 0
    stack.length = 0
    stack.push(i)
    seen[i] = 1
    while (stack.length > 0) {
      const cur = stack.pop()
      comp.push(cur)
      const cx = cur % width
      const cy = (cur / width) | 0
      sumX += cx
      sumY += cy
      if (cx > 0 && !seen[cur - 1] && src[cur - 1] >= 48) {
        seen[cur - 1] = 1
        stack.push(cur - 1)
      }
      if (cx < width - 1 && !seen[cur + 1] && src[cur + 1] >= 48) {
        seen[cur + 1] = 1
        stack.push(cur + 1)
      }
      if (cy > 0 && !seen[cur - width] && src[cur - width] >= 48) {
        seen[cur - width] = 1
        stack.push(cur - width)
      }
      if (cy < height - 1 && !seen[cur + width] && src[cur + width] >= 48) {
        seen[cur + width] = 1
        stack.push(cur + width)
      }
    }
    const meanX = sumX / Math.max(1, comp.length)
    const meanY = sumY / Math.max(1, comp.length)
    const isOuterFingernail =
      meanY > height * 0.58 && (meanX < width * 0.25 || meanX > width * 0.75)
    const neededSize = meanY < height * 0.16 ? Math.min(minSize, 6) : minSize
    if (comp.length >= neededSize && !isOuterFingernail) {
      for (const idx of comp) out[idx] = src[idx]
    }
  }
  return out
}

function morphClose(src, width, height, radius = 2) {
  const dil = new Uint8Array(src.length)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let mx = 0
      for (let dy = -radius; dy <= radius; dy++) {
        const yy = clamp(y + dy, 0, height - 1)
        for (let dx = -radius; dx <= radius; dx++) {
          const xx = clamp(x + dx, 0, width - 1)
          const v = src[yy * width + xx]
          if (v > mx) mx = v
        }
      }
      dil[y * width + x] = mx
    }
  }
  const ero = new Uint8Array(src.length)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let mn = 255
      for (let dy = -radius; dy <= radius; dy++) {
        const yy = clamp(y + dy, 0, height - 1)
        for (let dx = -radius; dx <= radius; dx++) {
          const xx = clamp(x + dx, 0, width - 1)
          const v = dil[yy * width + xx]
          if (v < mn) mn = v
        }
      }
      ero[y * width + x] = mn
    }
  }
  return ero
}

function fillInteriorHoles(src, width, height) {
  const n = src.length
  const outside = new Uint8Array(n)
  const queue = new Int32Array(n)
  let qHead = 0
  let qTail = 0

  const tryPush = (idx) => {
    if (!outside[idx] && src[idx] < 110) {
      outside[idx] = 1
      queue[qTail++] = idx
    }
  }
  for (let x = 0; x < width; x++) {
    tryPush(x)
    tryPush((height - 1) * width + x)
  }
  for (let y = 0; y < height; y++) {
    tryPush(y * width)
    tryPush(y * width + width - 1)
  }
  while (qHead < qTail) {
    const cur = queue[qHead++]
    const cx = cur % width
    const cy = (cur / width) | 0
    if (cx > 0) tryPush(cur - 1)
    if (cx < width - 1) tryPush(cur + 1)
    if (cy > 0) tryPush(cur - width)
    if (cy < height - 1) tryPush(cur + width)
  }
  const out = new Uint8Array(src)
  for (let i = 0; i < n; i++) {
    if (!outside[i] && out[i] < 245) out[i] = 245
  }
  return out
}

function boxBlur(src, width, height, radius = 1) {
  const out = new Uint8Array(src.length)
  const div = (radius * 2 + 1) * (radius * 2 + 1)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0
      for (let dy = -radius; dy <= radius; dy++) {
        const yy = clamp(y + dy, 0, height - 1)
        for (let dx = -radius; dx <= radius; dx++) {
          const xx = clamp(x + dx, 0, width - 1)
          sum += src[yy * width + xx]
        }
      }
      out[y * width + x] = Math.round(sum / div)
    }
  }
  return out
}

/**
 * Extracts crisp light-cool-grey (#E2E2E2) garment masks cleanly separated
 * from warm brown skin and dark studio backdrop, then splits `upperMask` (bra)
 * vs `lowerMask` (brief) along the bare-midriff valley row.
 */
function softEdgeDilate(src, rgb, outsideBg, width, height, minLum = 60) {
  const out = new Uint8Array(src)
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x
      if (src[idx] > 215 || outsideBg[idx]) continue
      const p = idx * 3
      const r = rgb[p]
      const g = rgb[p + 1]
      const b = rgb[p + 2]
      const lum = 0.299 * r + 0.587 * g + 0.114 * b
      const warmth = r - b
      const rgDiff = r - g
      // Expand 1-2px into anti-aliased skin/fabric transitions without spilling onto dark studio backdrop or warm skin
      if (rgDiff > 27 || warmth > 46 || lum < minLum) continue
      let maxNb = 0
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const v = src[(y + dy) * width + (x + dx)]
          if (v > maxNb) maxNb = v
        }
      }
      if (maxNb > 120) {
        const borderWeight = smoothstep(27, 10, rgDiff)
        out[idx] = Math.max(src[idx], Math.round(maxNb * Math.max(0.78, borderWeight)))
      }
    }
  }
  return out
}

function computeOutsideBackdrop(
  rgb,
  width,
  height,
  { maxLum = 58, maxSideLum = maxLum, maxChroma = 18, skipBottomCenter = false } = {},
) {
  const n = width * height
  const outsideBg = new Uint8Array(n)
  const queue = new Int32Array(n)
  let qHead = 0
  let qTail = 0

  const isBgPixel = (idx) => {
    const p = idx * 3
    const x = idx % width
    const r = rgb[p]
    const g = rgb[p + 1]
    const b = rgb[p + 2]
    const lum = 0.299 * r + 0.587 * g + 0.114 * b
    const warmth = r - b
    const chroma = Math.max(r, g, b) - Math.min(r, g, b)
    const effectiveMaxLum = x < width * 0.28 || x > width * 0.72 ? maxSideLum : maxLum
    return lum < effectiveMaxLum && chroma <= maxChroma && Math.abs(warmth) <= maxChroma
  }

  const tryPush = (idx) => {
    if (!outsideBg[idx] && isBgPixel(idx)) {
      outsideBg[idx] = 1
      queue[qTail++] = idx
    }
  }

  for (let x = 0; x < width; x++) {
    tryPush(x)
    if (!skipBottomCenter || x < width * 0.2 || x > width * 0.8) {
      tryPush((height - 1) * width + x)
    }
  }
  for (let y = 0; y < height; y++) {
    tryPush(y * width)
    tryPush(y * width + width - 1)
  }

  while (qHead < qTail) {
    const cur = queue[qHead++]
    const cx = cur % width
    const cy = (cur / width) | 0
    if (cx > 0) tryPush(cur - 1)
    if (cx < width - 1) tryPush(cur + 1)
    if (cy > 0) tryPush(cur - width)
    if (cy < height - 1) tryPush(cur + width)
  }
  return outsideBg
}

function extractGreyMasks(
  rgb,
  width,
  height,
  {
    mode = "full_set",
    minComponentSize = 45,
    minEdgeLum = 68,
    sheerLace = false,
    skipBottomCenter = true,
    morphRadius,
  } = {},
) {
  const isFullGarment = mode === "full_garment"
  const n = width * height
  const outsideBg = computeOutsideBackdrop(
    rgb,
    width,
    height,
    isFullGarment
      ? { maxLum: 62, maxSideLum: 86, maxChroma: 18, skipBottomCenter }
      : undefined,
  )
  const skinRaw = new Uint8Array(n)
  const seeds = new Uint8Array(n)
  const growEligible = new Uint8Array(n)

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x
      const p = idx * 3
      const r = rgb[p]
      const g = rgb[p + 1]
      const b = rgb[p + 2]

      const lum = 0.299 * r + 0.587 * g + 0.114 * b
      const warmth = r - b
      const rgDiff = r - g
      const chroma = Math.max(r, g, b) - Math.min(r, g, b)

      if (!outsideBg[idx] && ((warmth >= 20 && lum >= 54) || (warmth >= 15 && lum >= 44 && rgDiff >= 6))) {
        skinRaw[idx] = clamp(Math.round((warmth - 13) * 14 + (lum - 44) * 2.5), 45, 255)
      }

      if (outsideBg[idx]) continue

      const inZone = isFullGarment
        ? x > 2 && x < width - 2 && y < height - 1
        : mode === "lower_only"
          ? y > height * 0.04 && y < height * 0.94 && x > width * 0.06 && x < width * 0.94
          : y < height * 0.90 && x > width * 0.08 && x < width * 0.92

      if (!inZone) continue

      if (isFullGarment) {
        const isLowerShortsShadow =
          y >= height * 0.52 && y <= height * 0.978 && x >= width * 0.24 && x <= width * 0.76
        const isSatinSeed =
          lum >= 104 && chroma <= 18 && Math.abs(warmth) <= 14 && rgDiff <= 10
        if (isSatinSeed) seeds[idx] = 1
        const isSatinEdge = isLowerShortsShadow
          ? lum >= 65 && chroma <= 28 && Math.abs(warmth) <= 28 && rgDiff <= 22
          : lum >= 88 && chroma <= 32 && Math.abs(warmth) <= 24 && rgDiff <= 18
        if (isSatinEdge) growEligible[idx] = 1
      } else {
        // Tier 1: Neutral cool-grey fabric OR bright top shoulder straps
        const isNeutralSeed = lum >= 76 && chroma <= 26 && Math.abs(warmth) <= 22 && rgDiff <= 15
        const isBrightStrapSeed = y < height * 0.16 && lum >= 145 && rgDiff <= 29 && warmth <= 48
        if (isNeutralSeed || isBrightStrapSeed) {
          seeds[idx] = 1
        }

        // Tier 2: Connected garment edges in mid/bright tones ONLY (strict lum >= minEdgeLum prevents arm-gap shadow leak; deep interior creases get closed by morphClose+fillInteriorHoles)
        const isLitEdge = lum >= minEdgeLum && chroma <= 48 && Math.abs(warmth) <= 46 && rgDiff <= 28
        if (isLitEdge) {
          growEligible[idx] = 1
        }
      }
    }
  }

  // BFS region-growing from neutral garment seeds to capture right-hip slivers & shoulder straps cleanly
  const grown = new Uint8Array(n)
  const queue = new Int32Array(n)
  let qHead = 0
  let qTail = 0
  for (let i = 0; i < n; i++) {
    if (seeds[i]) {
      grown[i] = 255
      queue[qTail++] = i
    }
  }
  while (qHead < qTail) {
    const cur = queue[qHead++]
    const cx = cur % width
    const cy = (cur / width) | 0
    if (cx > 0 && !grown[cur - 1] && growEligible[cur - 1]) {
      grown[cur - 1] = 255
      queue[qTail++] = cur - 1
    }
    if (cx < width - 1 && !grown[cur + 1] && growEligible[cur + 1]) {
      grown[cur + 1] = 255
      queue[qTail++] = cur + 1
    }
    if (cy > 0 && !grown[cur - width] && growEligible[cur - width]) {
      grown[cur - width] = 255
      queue[qTail++] = cur - width
    }
    if (cy < height - 1 && !grown[cur + width] && growEligible[cur + width]) {
      grown[cur + width] = 255
      queue[qTail++] = cur + width
    }
  }

  const closed = morphClose(grown, width, height, morphRadius ?? (isFullGarment ? 3 : 5))
  // Fill narrow dark shadow creases between thighs/glutes/shorts (surrounded left & right by garment)
  const bridged = new Uint8Array(closed)
  const maxBridgeScan = isFullGarment ? 64 : 26
  const maxBridgeRg = isFullGarment ? 22 : 16
  const minBridgeLum = mode === "lower_only" ? 56 : 26
  for (let y = 0; y < height; y++) {
    for (let x = maxBridgeScan + 2; x < width - (maxBridgeScan + 2); x++) {
      const idx = y * width + x
      if (bridged[idx] >= 200 || outsideBg[idx]) continue
      const p = idx * 3
      const r = rgb[p], g = rgb[p + 1], b = rgb[p + 2]
      const lum = 0.299 * r + 0.587 * g + 0.114 * b
      const chroma = Math.max(r, g, b) - Math.min(r, g, b)
      if (lum < minBridgeLum || chroma > 28 || r - g > maxBridgeRg) continue
      let hitL = false
      let hitR = false
      for (let d = 1; d <= maxBridgeScan; d++) {
        if (closed[idx - d] >= 200) hitL = true
        if (closed[idx + d] >= 200) hitR = true
        if (hitL && hitR) {
          bridged[idx] = 255
          break
        }
      }
      if (!bridged[idx] && isFullGarment && y > height * 0.52) {
        let hitUp = false
        let hitDown = false
        for (let dy = 1; dy <= 28; dy++) {
          if (y - dy >= 0 && closed[(y - dy) * width + x] >= 200) hitUp = true
          if (y + dy < height && closed[(y + dy) * width + x] >= 200) hitDown = true
          if (hitUp && hitDown) {
            bridged[idx] = 255
            break
          }
        }
      }
    }
  }
  const solid = fillInteriorHoles(bridged, width, height)
  if (isFullGarment) {
    for (let i = 0; i < n; i++) {
      if (!solid[i]) continue
      const p = i * 3
      const r = rgb[p], g = rgb[p + 1], b = rgb[p + 2]
      if (r - b >= 32 && r - g >= 18) {
        solid[i] = 0
      }
    }
  }
  const components = keepGarmentComponents(solid, width, height, minComponentSize)
  const minDilateLum = isFullGarment ? 84 : 60
  const dilated = softEdgeDilate(
    softEdgeDilate(components, rgb, outsideBg, width, height, minDilateLum),
    rgb,
    outsideBg,
    width,
    height,
    minDilateLum,
  )
  // 2-pass Gaussian-approximation blur + anti-alias ramp eliminates horizontal waistband stair-stepping cleanly
  const blurredOnce = boxBlur(dilated, width, height, 1)
  const blurredTwice = boxBlur(blurredOnce, width, height, 1)
  const garmentFeathered = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    const v = blurredTwice[i]
    garmentFeathered[i] =
      v >= 230 ? 255 : v <= 14 ? 0 : Math.round(smoothstep(14, 230, v) * 255)
  }
  const skinFeathered = boxBlur(skinRaw, width, height, 1)

  for (let i = 0; i < n; i++) {
    if (outsideBg[i]) garmentFeathered[i] = 0
    if (sheerLace && garmentFeathered[i] > 0) {
      const p = i * 3
      const r = rgb[p]
      const g = rgb[p + 1]
      const b = rgb[p + 2]
      const warmth = r - b
      const rg = r - g
      const skinThrough = clamp(Math.max((warmth - 10) / 52, (rg - 8) / 36), 0, 0.78)
      const threadDensity = 1 - skinThrough
      garmentFeathered[i] = Math.round(garmentFeathered[i] * threadDensity)
      if (warmth >= 15) {
        skinFeathered[i] = Math.max(skinFeathered[i], Math.round(255 * skinThrough))
      }
    } else if (garmentFeathered[i] > 20) {
      skinFeathered[i] = Math.round(skinFeathered[i] * (1 - garmentFeathered[i] / 255))
    }
  }

  if (mode === "lower_only") {
    return {
      rgb,
      skinMask: skinFeathered,
      upperMask: null,
      lowerMask: garmentFeathered,
    }
  }

  if (mode === "upper_only") {
    return {
      rgb,
      skinMask: skinFeathered,
      upperMask: garmentFeathered,
      lowerMask: null,
    }
  }

  if (mode === "full_garment") {
    return {
      rgb,
      skinMask: skinFeathered,
      upperMask: garmentFeathered,
      lowerMask: null,
    }
  }

  // Locate the bare midriff valley between bra (~y=0.10..0.44) and briefs (~y=0.52..0.86)
  let waistSplitY = Math.round(height * 0.48)
  let minRowSum = Infinity
  for (let y = Math.round(height * 0.38); y <= Math.round(height * 0.56); y++) {
    let rowSum = 0
    for (let x = 0; x < width; x++) {
      rowSum += garmentFeathered[y * width + x]
    }
    if (rowSum < minRowSum) {
      minRowSum = rowSum
      waistSplitY = y
    }
  }

  const upperMask = new Uint8Array(n)
  const lowerMask = new Uint8Array(n)
  for (let y = 0; y < height; y++) {
    const dst = y < waistSplitY ? upperMask : lowerMask
    for (let x = 0; x < width; x++) {
      const idx = y * width + x
      dst[idx] = garmentFeathered[idx]
    }
  }

  return {
    rgb,
    skinMask: skinFeathered,
    upperMask,
    lowerMask,
  }
}

function warpSizeTier({ rgb, skinMask, upperMask, lowerMask }, profile) {
  if (
    Math.abs(profile.shoulderScaleX - 1) < 0.001 &&
    Math.abs(profile.waistScaleX - 1) < 0.001 &&
    Math.abs(profile.hipScaleX - 1) < 0.001
  ) {
    return { rgb, skinMask, upperMask, lowerMask }
  }

  const outRgb = Buffer.alloc(OUT_W * OUT_H * 3)
  const outSkin = new Uint8Array(OUT_W * OUT_H)
  const outUp = new Uint8Array(OUT_W * OUT_H)
  const outLo = new Uint8Array(OUT_W * OUT_H)
  const cx = OUT_W / 2

  for (let y = 0; y < OUT_H; y++) {
    const yf = y / (OUT_H - 1)
    const rowScale =
      yf < 0.5
        ? lerp(profile.shoulderScaleX, profile.waistScaleX, smoothstep(0.15, 0.5, yf))
        : lerp(profile.waistScaleX, profile.hipScaleX, smoothstep(0.5, 0.85, yf))

    for (let x = 0; x < OUT_W; x++) {
      const dxNorm = (x - cx) / (OUT_W * 0.44)
      const edgeFalloff = Math.exp(-Math.pow(dxNorm / 1.15, 4))
      const effectiveScale = lerp(1, rowScale, edgeFalloff)
      const sx = clamp(cx + (x - cx) / effectiveScale, 0, OUT_W - 1.001)
      const x0 = Math.floor(sx)
      const x1 = Math.min(OUT_W - 1, x0 + 1)
      const tx = sx - x0

      const dstIdx = y * OUT_W + x
      const p0 = (y * OUT_W + x0) * 3
      const p1 = (y * OUT_W + x1) * 3
      const dstP = dstIdx * 3

      outRgb[dstP] = Math.round(lerp(rgb[p0], rgb[p1], tx))
      outRgb[dstP + 1] = Math.round(lerp(rgb[p0 + 1], rgb[p1 + 1], tx))
      outRgb[dstP + 2] = Math.round(lerp(rgb[p0 + 2], rgb[p1 + 2], tx))

      const i0 = y * OUT_W + x0
      const i1 = y * OUT_W + x1
      outSkin[dstIdx] = Math.round(lerp(skinMask[i0], skinMask[i1], tx))
      if (outUp && upperMask) outUp[dstIdx] = Math.round(lerp(upperMask[i0], upperMask[i1], tx))
      if (outLo && lowerMask) outLo[dstIdx] = Math.round(lerp(lowerMask[i0], lowerMask[i1], tx))
    }
  }

  return {
    rgb: outRgb,
    skinMask: outSkin,
    upperMask: outUp,
    lowerMask: outLo,
  }
}

function warpSizeTierSafe({ rgb, skinMask, upperMask, lowerMask }, profile) {
  if (
    Math.abs(profile.shoulderScaleX - 1) < 0.001 &&
    Math.abs(profile.waistScaleX - 1) < 0.001 &&
    Math.abs(profile.hipScaleX - 1) < 0.001
  ) {
    return { rgb, skinMask, upperMask, lowerMask }
  }
  const dummy = new Uint8Array(OUT_W * OUT_H)
  const res = warpSizeTier(
    {
      rgb,
      skinMask: skinMask ?? dummy,
      upperMask: upperMask ?? dummy,
      lowerMask: lowerMask ?? dummy,
    },
    profile,
  )
  return {
    rgb: res.rgb,
    skinMask: skinMask ? res.skinMask : null,
    upperMask: upperMask ? res.upperMask : null,
    lowerMask: lowerMask ? res.lowerMask : null,
  }
}

function applySkinShift({ rgb, skinMask }, shift) {
  if (shift[0] === 1 && shift[1] === 1 && shift[2] === 1) return rgb
  const out = Buffer.from(rgb)
  for (let i = 0; i < skinMask.length; i++) {
    const sk = skinMask[i] / 255
    if (sk > 0.02) {
      const p = i * 3
      out[p] = clamp(Math.round(lerp(rgb[p], rgb[p] * shift[0], sk)))
      out[p + 1] = clamp(Math.round(lerp(rgb[p + 1], rgb[p + 1] * shift[1], sk)))
      out[p + 2] = clamp(Math.round(lerp(rgb[p + 2], rgb[p + 2] * shift[2], sk)))
    }
  }
  return out
}

async function saveSilhouetteFrame(dir, idx, frame) {
  fs.mkdirSync(dir, { recursive: true })
  const pad = String(idx).padStart(2, "0")
  await sharp(frame.rgb, { raw: { width: OUT_W, height: OUT_H, channels: 3 } })
    .webp({ quality: 90 })
    .toFile(path.join(dir, `frame_${pad}.webp`))

  if (frame.skinMask) {
    await sharp(frame.skinMask, { raw: { width: OUT_W, height: OUT_H, channels: 1 } })
      .png({ compressionLevel: 9 })
      .toFile(path.join(dir, `skin_mask_${pad}.png`))
  }
  if (frame.upperMask) {
    await sharp(frame.upperMask, { raw: { width: OUT_W, height: OUT_H, channels: 1 } })
      .png({ compressionLevel: 9 })
      .toFile(path.join(dir, `upper_mask_${pad}.png`))
  }
  if (frame.lowerMask) {
    await sharp(frame.lowerMask, { raw: { width: OUT_W, height: OUT_H, channels: 1 } })
      .png({ compressionLevel: 9 })
      .toFile(path.join(dir, `lower_mask_${pad}.png`))
  }
}

function hexToRgb(hex) {
  const n = parseInt(hex.replace("#", ""), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function tintPixelCheck(r, g, b, targetRgb, maskAlpha, baseLum) {
  const m = maskAlpha / 255
  const [tr0, tg0, tb0] = targetRgb
  const targetLum = (0.299 * tr0 + 0.587 * tg0 + 0.114 * tb0) / 255
  const shade = clamp(baseLum / 0.74, 0.32, 1.24)
  const L = clamp((baseLum - 0.18) / 0.7, 0, 1)
  const darkness = Math.max(0, 1 - targetLum / 0.3)
  const darkLift = darkness * (Math.pow(L, 1.45) * 44 + Math.pow(L, 3.0) * 28 + 8 * L)
  const specularBoost = (baseLum > 0.86 ? (baseLum - 0.86) * 140 : 0) + darkLift
  const tr = clamp(tr0 * shade + specularBoost)
  const tg = clamp(tg0 * shade + specularBoost)
  const tb = clamp(tb0 * shade + specularBoost)
  return [r + (tr - r) * m, g + (tg - g) * m, b + (tb - b) * m]
}

async function writeCheckRender(outPath, frame, upperHex, lowerHex) {
  const out = Buffer.from(frame.rgb)
  const upRgb = upperHex ? hexToRgb(upperHex) : null
  const loRgb = lowerHex ? hexToRgb(lowerHex) : null
  const n = OUT_W * OUT_H
  for (let i = 0; i < n; i++) {
    const p = i * 3
    const br = frame.rgb[p]
    const bg = frame.rgb[p + 1]
    const bb = frame.rgb[p + 2]
    let r = br
    let g = bg
    let b = bb
    const baseLum = (0.299 * br + 0.587 * bg + 0.114 * bb) / 255
    if (upRgb && frame.upperMask && frame.upperMask[i] > 4) {
      ;[r, g, b] = tintPixelCheck(r, g, b, upRgb, frame.upperMask[i], baseLum)
    }
    if (loRgb && frame.lowerMask && frame.lowerMask[i] > 4) {
      ;[r, g, b] = tintPixelCheck(r, g, b, loRgb, frame.lowerMask[i], baseLum)
    }
    out[p] = clamp(Math.round(r))
    out[p + 1] = clamp(Math.round(g))
    out[p + 2] = clamp(Math.round(b))
  }
  fs.mkdirSync(path.dirname(outPath), { recursive: true })
  await sharp(out, { raw: { width: OUT_W, height: OUT_H, channels: 3 } })
    .png({ compressionLevel: 6 })
    .toFile(outPath)
}

function writeManifest() {
  fs.mkdirSync(V2_ROOT, { recursive: true })
  fs.mkdirSync(LEGACY_ROOT, { recursive: true })

  const silhouettes = {}
  const silRoot = path.join(V2_ROOT, "silhouettes")
  if (fs.existsSync(silRoot)) {
    for (const silEntry of fs.readdirSync(silRoot, { withFileTypes: true })) {
      if (!silEntry.isDirectory()) continue
      const sizeTiers = []
      let hasUpperMask = false
      let hasLowerMask = false
      for (const tier of Object.keys(SIZE_TIERS)) {
        const tierDir = path.join(silRoot, silEntry.name, tier)
        if (!fs.existsSync(tierDir)) continue
        const ready = [0, 1, 2, 3, 4, 5, 6, 7].every((i) =>
          fs.existsSync(path.join(tierDir, `frame_${String(i).padStart(2, "0")}.webp`)),
        )
        if (!ready) continue
        sizeTiers.push(tier)
        if (fs.existsSync(path.join(tierDir, "upper_mask_00.png"))) hasUpperMask = true
        if (fs.existsSync(path.join(tierDir, "lower_mask_00.png"))) hasLowerMask = true
      }
      if (sizeTiers.length) {
        silhouettes[silEntry.name] = {
          sizeTiers,
          hasUpperMask,
          hasLowerMask,
          frameCount: 8,
        }
      }
    }
  }

  const variants = {}
  const varRoot = path.join(V2_ROOT, "variants")
  if (fs.existsSync(varRoot)) {
    for (const prodEntry of fs.readdirSync(varRoot, { withFileTypes: true })) {
      if (!prodEntry.isDirectory()) continue
      const colorMap = {}
      for (const colEntry of fs.readdirSync(path.join(varRoot, prodEntry.name), { withFileTypes: true })) {
        if (!colEntry.isDirectory()) continue
        const sizeTiers = []
        for (const tier of Object.keys(SIZE_TIERS)) {
          const tierDir = path.join(varRoot, prodEntry.name, colEntry.name, tier)
          if (!fs.existsSync(tierDir)) continue
          const ready = [0, 1, 2, 3, 4, 5, 6, 7].every((i) =>
            fs.existsSync(path.join(tierDir, `frame_${String(i).padStart(2, "0")}.webp`)),
          )
          if (ready) sizeTiers.push(tier)
        }
        if (sizeTiers.length) colorMap[colEntry.name] = { sizeTiers, frameCount: 8 }
      }
      if (Object.keys(colorMap).length) variants[prodEntry.name] = colorMap
    }
  }

  const legacyAssets = {}
  for (const prodDir of fs.readdirSync(LEGACY_ROOT, { withFileTypes: true })) {
    if (!prodDir.isDirectory() || prodDir.name === "shells") continue
    const colorMap = {}
    for (const colDir of fs.readdirSync(path.join(LEGACY_ROOT, prodDir.name), { withFileTypes: true })) {
      if (!colDir.isDirectory()) continue
      const skinTones = []
      for (const skinDir of fs.readdirSync(path.join(LEGACY_ROOT, prodDir.name, colDir.name), { withFileTypes: true })) {
        if (!skinDir.isDirectory()) continue
        const ready = [0, 1, 2, 3, 4, 5, 6, 7].every((i) =>
          fs.existsSync(path.join(LEGACY_ROOT, prodDir.name, colDir.name, skinDir.name, `frame_${i}.webp`)),
        )
        if (ready) skinTones.push(skinDir.name)
      }
      if (skinTones.length) colorMap[colDir.name] = skinTones.sort()
    }
    if (Object.keys(colorMap).length) legacyAssets[prodDir.name] = colorMap
  }

  const manifest = {
    generated_at: new Date().toISOString(),
    frame_count: 8,
    silhouettes,
    variants,
    legacyAssets,
  }
  fs.writeFileSync(path.join(V2_ROOT, "manifest.json"), JSON.stringify(manifest, null, 2))
  fs.writeFileSync(
    path.join(LEGACY_ROOT, "manifest.json"),
    JSON.stringify({ generated_at: manifest.generated_at, frame_count: 8, assets: legacyAssets, v2: manifest }, null, 2),
  )
  fs.writeFileSync(
    MANIFEST_TS_PATH,
    `// Auto-generated by scripts/build-fit-preview-assets.mjs\nexport const FIT_PREVIEW_MANIFEST = ${JSON.stringify(legacyAssets, null, 2)} as const\nexport const FIT_PREVIEW_V2_MANIFEST = ${JSON.stringify({ silhouettes, variants }, null, 2)} as const\n`,
  )
  return manifest
}

async function main() {
  if (!fs.existsSync(SHEET_A_PATH)) {
    throw new Error(`Missing verified Sheet A at ${SHEET_A_PATH}`)
  }

  const seamlessCells = await extractCanonicalCells(SHEET_A_PATH, {
    cellMap: [0, 7, 6, 5, 4, 3, 2, 1],
    trimTopPct: 0.095,
    trimBottomPct: 0.008,
  })

  for (let idx = 0; idx < 8; idx++) {
    const baseFrame = extractGreyMasks(seamlessCells[idx], OUT_W, OUT_H, {
      mode: "full_set",
    })

    for (const [tierKey, profile] of Object.entries(SIZE_TIERS)) {
      const sized = warpSizeTierSafe(baseFrame, profile)
      await saveSilhouetteFrame(
        path.join(V2_ROOT, "silhouettes", "seamless_set", tierKey),
        idx,
        sized,
      )

      if (tierKey === "m" && [0, 2, 4, 6].includes(idx)) {
        await writeCheckRender(
          path.join(CHECK_DIR, `seamless_m_${idx * 45}_black.png`),
          sized,
          "#171618",
          "#171618",
        )
        if (idx === 0) {
          await writeCheckRender(
            path.join(CHECK_DIR, `seamless_m_0_caramel_black.png`),
            sized,
            "#B47548",
            "#171618",
          )
        }
      }

      for (const [toneKey, shift] of Object.entries(SKIN_TONES)) {
        const shellDir = path.join(V2_ROOT, "shells", tierKey, toneKey)
        fs.mkdirSync(shellDir, { recursive: true })
        const shiftedRgb = applySkinShift(sized, shift)
        const pad = String(idx).padStart(2, "0")
        await sharp(shiftedRgb, { raw: { width: OUT_W, height: OUT_H, channels: 3 } })
          .webp({ quality: 90 })
          .toFile(path.join(shellDir, `frame_${pad}.webp`))
      }
    }

    process.stdout.write(`Built seamless_set frame ${idx * 45}° (4 size tiers x 4 skin tones)\n`)
  }

  if (fs.existsSync(SHEET_C_BOYSHORT_PATH)) {
    const boyshortCells = await extractCanonicalCells(SHEET_C_BOYSHORT_PATH, {
      cellMap: [0, 1, 2, 3, 4, 5, 6, 7],
      trimTopPct: 0.02,
      trimBottomPct: 0.16,
    })
    for (let idx = 0; idx < 8; idx++) {
      const baseFrame = extractGreyMasks(boyshortCells[idx], OUT_W, OUT_H, {
        mode: "lower_only",
      })
      for (const [tierKey, profile] of Object.entries(SIZE_TIERS)) {
        const sized = warpSizeTierSafe(baseFrame, profile)
        await saveSilhouetteFrame(
          path.join(V2_ROOT, "silhouettes", "boyshort", tierKey),
          idx,
          sized,
        )
        if (tierKey === "m" && (idx === 0 || idx === 4)) {
          await writeCheckRender(
            path.join(
              CHECK_DIR,
              idx === 0 ? "boyshort_m_0_ivory.png" : "boyshort_m_180_black.png",
            ),
            sized,
            null,
            idx === 0 ? "#EFE9DD" : "#171618",
          )
        }
      }
    }
    process.stdout.write(`Built boyshort silhouette (8 angles x 4 size tiers)\n`)
  }

  if (fs.existsSync(SHEET_E2_TARTAN_PATH)) {
    const tartanCells = await extractCanonicalCells(SHEET_E2_TARTAN_PATH, {
      cellMap: [0, 7, 6, 5, 4, 3, 2, 1],
      trimTopPct: 0.095,
      trimBottomPct: 0.01,
    })
    for (let idx = 0; idx < 8; idx++) {
      const pad = String(idx).padStart(2, "0")
      for (const [tierKey, profile] of Object.entries(SIZE_TIERS)) {
        const sized = warpSizeTierSafe(
          { rgb: tartanCells[idx], skinMask: null, upperMask: null, lowerMask: null },
          profile,
        )
        const dir = path.join(
          V2_ROOT,
          "variants",
          "christmas-tartan-pajamas",
          "crimson-tartan",
          tierKey,
        )
        fs.mkdirSync(dir, { recursive: true })
        await sharp(sized.rgb, { raw: { width: OUT_W, height: OUT_H, channels: 3 } })
          .webp({ quality: 90 })
          .toFile(path.join(dir, `frame_${pad}.webp`))

        if (tierKey === "m" && (idx === 0 || idx === 2 || idx === 4)) {
          await sharp(sized.rgb, { raw: { width: OUT_W, height: OUT_H, channels: 3 } })
            .png({ compressionLevel: 6 })
            .toFile(path.join(CHECK_DIR, `tartan_m_${idx * 45}.png`))
        }
      }
    }
    process.stdout.write(`Built christmas-tartan-pajamas/crimson-tartan variant (8 angles x 4 size tiers)\n`)
  }

  const inboxPajamaPath = findInboxAsset("360-turntables", "pajama_set")
  const pajamaSheetPath = inboxPajamaPath ?? SHEET_E1_SATIN_PAJAMA_PATH
  if (fs.existsSync(pajamaSheetPath)) {
    const pajamaCells = await extractCanonicalCells(pajamaSheetPath, {
      cellMap: [0, 7, 6, 5, 4, 3, 2, 1],
      trimTopPct: inboxPajamaPath ? 0.055 : 0.088,
      trimBottomPct: 0.008,
    })
    for (let idx = 0; idx < 8; idx++) {
      const baseFrame = extractGreyMasks(pajamaCells[idx], OUT_W, OUT_H, {
        mode: "full_garment",
        skipBottomCenter: !inboxPajamaPath,
      })
      for (const [tierKey, profile] of Object.entries(SIZE_TIERS)) {
        const sized = warpSizeTierSafe(baseFrame, profile)
        await saveSilhouetteFrame(
          path.join(V2_ROOT, "silhouettes", "pajama_set", tierKey),
          idx,
          sized,
        )
        if (tierKey === "m" && (idx === 0 || idx === 2 || idx === 4)) {
          await writeCheckRender(
            path.join(CHECK_V5_DIR, `pajama_m_${idx * 45}_champagne.png`),
            sized,
            "#DFC9AA",
            null,
          )
          if (idx === 0) {
            await writeCheckRender(
              path.join(CHECK_V5_DIR, `pajama_m_0_black.png`),
              sized,
              "#121216",
              null,
            )
          }
        }
      }
    }
    process.stdout.write(`Built pajama_set silhouette (8 angles x 4 size tiers)\n`)
  }

  const inboxSilhouettes = [
    {
      name: "boxer_short",
      mode: "lower_only",
      minComponentSize: 45,
      minEdgeLum: 68,
      morphRadius: 2,
      trimTopPct: 0.02,
      trimBottomPct: 0.16,
      upperHex: null,
      lowerHex: "#EFE9DD",
      extra180Hex: "#171618",
      extra180Name: "boxer_m_180_black.png",
      checkPrefix: "boxer",
    },
    {
      name: "lace_set",
      mode: "full_set",
      minComponentSize: 24,
      minEdgeLum: 68,
      sheerLace: true,
      trimTopPct: 0.088,
      trimBottomPct: 0.008,
      upperHex: "#632030",
      lowerHex: "#632030",
      altUpperHex: "#632030",
      altLowerHex: "#171618",
      checkPrefix: "lace",
    },
    {
      name: "thong",
      mode: "lower_only",
      minComponentSize: 14,
      minEdgeLum: 68,
      trimTopPct: 0.02,
      trimBottomPct: 0.14,
      upperHex: null,
      lowerHex: "#171618",
      extra180Hex: "#C9A183",
      extra180Name: "thong_m_180_nude.png",
      checkPrefix: "thong",
    },
    {
      name: "boob_tape",
      mode: "upper_only",
      minComponentSize: 20,
      minEdgeLum: 68,
      trimTopPct: 0.09,
      trimBottomPct: 0.02,
      upperHex: "#B47548",
      lowerHex: null,
      checkPrefix: "boob_tape",
    },
    {
      name: "g_string",
      mode: "lower_only",
      minComponentSize: 8,
      minEdgeLum: 68,
      sheerLace: true,
      trimTopPct: 0.02,
      trimBottomPct: 0.14,
      upperHex: null,
      lowerHex: "#171618",
      extra180Hex: "#632030",
      extra180Name: "gstring_m_180_burgundy.png",
      checkPrefix: "gstring",
    },
  ]

  for (const spec of inboxSilhouettes) {
    const assetPath = findInboxAsset("360-turntables", spec.name)
    if (!assetPath) continue
    const cells = await extractCanonicalCells(assetPath, {
      cellMap: [0, 7, 6, 5, 4, 3, 2, 1],
      trimTopPct: spec.trimTopPct,
      trimBottomPct: spec.trimBottomPct,
    })
    for (let idx = 0; idx < 8; idx++) {
      const baseFrame = extractGreyMasks(cells[idx], OUT_W, OUT_H, {
        mode: spec.mode,
        minComponentSize: spec.minComponentSize,
        minEdgeLum: spec.minEdgeLum,
        sheerLace: Boolean(spec.sheerLace),
        morphRadius: spec.morphRadius,
      })
      for (const [tierKey, profile] of Object.entries(SIZE_TIERS)) {
        const sized = warpSizeTierSafe(baseFrame, profile)
        await saveSilhouetteFrame(
          path.join(V2_ROOT, "silhouettes", spec.name, tierKey),
          idx,
          sized,
        )
        if (tierKey === "m" && (idx === 0 || idx === 2 || idx === 4)) {
          await writeCheckRender(
            path.join(CHECK_V5_DIR, `${spec.checkPrefix}_m_${idx * 45}.png`),
            sized,
            spec.upperHex,
            spec.lowerHex,
          )
          if (idx === 0 && spec.altLowerHex) {
            await writeCheckRender(
              path.join(CHECK_V5_DIR, `${spec.checkPrefix}_m_0_mix.png`),
              sized,
              spec.altUpperHex,
              spec.altLowerHex,
            )
          }
          if (idx === 4 && spec.extra180Hex && spec.extra180Name) {
            await writeCheckRender(
              path.join(CHECK_V5_DIR, spec.extra180Name),
              sized,
              null,
              spec.extra180Hex,
            )
          }
        }
      }
    }
    process.stdout.write(`Built ${spec.name} silhouette from inbox (${assetPath})\n`)
  }

  const manifest = writeManifest()
  console.log("Rebuilt unified fit-preview manifest:", {
    silhouettes: Object.keys(manifest.silhouettes),
    variants: Object.keys(manifest.variants),
  })
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
