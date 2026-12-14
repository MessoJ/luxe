import fs from "node:fs"
import path from "node:path"
import sharp from "sharp"
import {
  FIT_SILHOUETTES,
  FIT_SIZE_TIERS,
  slugifyFitSegment,
  type FitPreviewSizeTier,
  type FitSilhouette,
} from "./luxe-garment-3d"

export const FIT_SKIN_TONES = [
  "Warm Brown",
  "Deep",
  "Tan",
  "Fair",
] as const

export const CANONICAL_STUDIO_SPEC = {
  aspectGrid: "4x2",
  anglesDeg: [0, 45, 90, 135, 180, 225, 270, 315] as const,
  frameSizePx: { width: 480, height: 600 },
  backdropHex: "#19120F",
  neutralGarmentBaseHex: "#E2E2E2",
  focalLengthMm: 85,
  framingRules: {
    full_set:
      "Unbroken continuous human torso from collarbones/shoulders down to upper-mid thighs, natural arms intact at sides, no head/face, no lower legs/knees.",
    upper_only:
      "Unbroken torso / optical crop framed from collarbones down to natural waist.",
    lower_only:
      "Unbroken torso / optical crop framed from natural waist/navel down to mid-upper thighs.",
  },
} as const

export function resolveFitPreviewV2Root(): string {
  const candidates = [
    path.resolve(process.cwd(), "apps/storefront/public/fit-preview"),
    path.resolve(process.cwd(), "../storefront/public/fit-preview"),
    path.resolve(__dirname, "../../../../../apps/storefront/public/fit-preview"),
    path.resolve(__dirname, "../../../../apps/storefront/public/fit-preview"),
  ]
  for (const dir of candidates) {
    if (fs.existsSync(dir)) return dir
  }
  return candidates[1]
}

export function resolveFitPreviewLegacyRoot(): string {
  const candidates = [
    path.resolve(process.cwd(), "apps/storefront/public/assets/fit-preview"),
    path.resolve(process.cwd(), "../storefront/public/assets/fit-preview"),
    path.resolve(__dirname, "../../../../../apps/storefront/public/assets/fit-preview"),
    path.resolve(__dirname, "../../../../apps/storefront/public/assets/fit-preview"),
  ]
  for (const dir of candidates) {
    if (fs.existsSync(dir)) return dir
  }
  return candidates[1]
}

function resolveManifestTsPath(): string | null {
  const candidates = [
    path.resolve(
      process.cwd(),
      "apps/storefront/src/lib/fit-preview-manifest.generated.ts",
    ),
    path.resolve(
      process.cwd(),
      "../storefront/src/lib/fit-preview-manifest.generated.ts",
    ),
  ]
  for (const candidate of candidates) {
    if (fs.existsSync(path.dirname(candidate))) return candidate
  }
  return null
}

export type UnifiedSilhouetteEntry = {
  sizeTiers: FitPreviewSizeTier[]
  hasUpperMask: boolean
  hasLowerMask: boolean
  frameCount: number
}

export type UnifiedVariantEntry = {
  sizeTiers: FitPreviewSizeTier[]
  frameCount: number
}

export type UnifiedFitPreviewManifest = {
  generated_at: string
  frame_count: number
  silhouettes: Record<string, UnifiedSilhouetteEntry>
  variants: Record<string, Record<string, UnifiedVariantEntry>>
  legacyAssets: Record<string, Record<string, string[]>>
}

const SOLID_TINTABLE_SILHOUETTES = new Set<FitSilhouette>([
  "seamless_bra",
  "seamless_brief",
  "thong",
  "boyshort",
  "boxer_short",
])

export function isSolidTintableSilhouette(silhouette: FitSilhouette): boolean {
  return SOLID_TINTABLE_SILHOUETTES.has(silhouette)
}

export function buildFitPreviewPromptSpec(input: {
  title: string
  fitSilhouette: FitSilhouette
  color: string
  skinTone?: string
  fabric?: string
}): {
  mode: "neutral_silhouette_template" | "variant_studio_shoot" | "none"
  targetDirectory: string
  prompt: string
} {
  if (input.fitSilhouette === "none") {
    return {
      mode: "none",
      targetDirectory: "",
      prompt: "Non-wearable product: display studio product gallery without a body model.",
    }
  }

  const silhouette = FIT_SILHOUETTES.includes(input.fitSilhouette)
    ? input.fitSilhouette
    : "seamless_brief"
  const skinTone = input.skinTone || "Warm Brown"
  const isSetOrTop =
    silhouette === "lingerie_set" ||
    silhouette === "pajama_set" ||
    silhouette === "seamless_bra" ||
    silhouette === "lace_bra" ||
    silhouette === "bralette" ||
    silhouette === "pajama_top"
  const framingSpec =
    silhouette === "thong" ||
    silhouette === "g_string" ||
    silhouette === "boyshort" ||
    silhouette === "boxer_short" ||
    silhouette === "pajama_bottom"
      ? CANONICAL_STUDIO_SPEC.framingRules.lower_only
      : CANONICAL_STUDIO_SPEC.framingRules.full_set

  const solidTintable = isSolidTintableSilhouette(silhouette)
  const colorInstruction = solidTintable
    ? `PURE NEUTRAL LIGHT COOL-GREY (${CANONICAL_STUDIO_SPEC.neutralGarmentBaseHex}) matte fabric (clean shadows and highlights, NO dark trim, NO black waistband)`
    : `${input.color} (${input.fabric?.replace(/_/g, " ") || "authentic editorial textile"})`

  const productSlug = slugifyFitSegment(input.title || silhouette)
  const colorSlug = slugifyFitSegment(input.color || "default")

  const targetDirectory = solidTintable
    ? `/fit-preview/silhouettes/${silhouette}/m/`
    : `/fit-preview/variants/${productSlug}/${colorSlug}/m/`

  const prompt = [
    `16:9 4x2 studio turntable grid (8 frames, zero labels/borders, 85mm studio lens).`,
    `Subject: Unbroken real human ${skinTone} female model, ${framingSpec}`,
    `Backdrop: Solid warm charcoal ${CANONICAL_STUDIO_SPEC.backdropHex}. Zero mannequin, zero CGI.`,
    `Garment (${silhouette.replace(/_/g, " ")}): Wearing ${colorInstruction}.`,
    `Angles: Row 1 [0°, 45°, 90°, 135°]; Row 2 [180°, 225°, 270°, 315°].`,
  ].join(" ")

  return {
    mode:
      solidTintable && !isSetOrTop
        ? "neutral_silhouette_template"
        : solidTintable
          ? "neutral_silhouette_template"
          : "variant_studio_shoot",
    targetDirectory,
    prompt,
  }
}

export function rebuildUnifiedManifest(): UnifiedFitPreviewManifest {
  const v2Root = resolveFitPreviewV2Root()
  const legacyRoot = resolveFitPreviewLegacyRoot()
  fs.mkdirSync(v2Root, { recursive: true })
  fs.mkdirSync(legacyRoot, { recursive: true })

  const silhouettes: Record<string, UnifiedSilhouetteEntry> = {}
  const silhouettesDir = path.join(v2Root, "silhouettes")
  if (fs.existsSync(silhouettesDir)) {
    for (const silEntry of fs.readdirSync(silhouettesDir, { withFileTypes: true })) {
      if (!silEntry.isDirectory()) continue
      const silPath = path.join(silhouettesDir, silEntry.name)
      const sizeTiers: FitPreviewSizeTier[] = []
      let hasUpperMask = false
      let hasLowerMask = false
      for (const tier of FIT_SIZE_TIERS) {
        const tierDir = path.join(silPath, tier)
        if (!fs.existsSync(tierDir)) continue
        const framesReady = [0, 1, 2, 3, 4, 5, 6, 7].every((i) =>
          fs.existsSync(path.join(tierDir, `frame_${String(i).padStart(2, "0")}.webp`)),
        )
        if (!framesReady) continue
        sizeTiers.push(tier)
        if (fs.existsSync(path.join(tierDir, "upper_mask_00.png"))) hasUpperMask = true
        if (fs.existsSync(path.join(tierDir, "lower_mask_00.png"))) hasLowerMask = true
      }
      if (sizeTiers.length > 0) {
        silhouettes[silEntry.name] = {
          sizeTiers,
          hasUpperMask,
          hasLowerMask,
          frameCount: 8,
        }
      }
    }
  }

  const variants: Record<string, Record<string, UnifiedVariantEntry>> = {}
  const variantsDir = path.join(v2Root, "variants")
  if (fs.existsSync(variantsDir)) {
    for (const prodEntry of fs.readdirSync(variantsDir, { withFileTypes: true })) {
      if (!prodEntry.isDirectory()) continue
      const prodPath = path.join(variantsDir, prodEntry.name)
      const colorMap: Record<string, UnifiedVariantEntry> = {}
      for (const colEntry of fs.readdirSync(prodPath, { withFileTypes: true })) {
        if (!colEntry.isDirectory()) continue
        const colPath = path.join(prodPath, colEntry.name)
        const sizeTiers: FitPreviewSizeTier[] = []
        for (const tier of FIT_SIZE_TIERS) {
          const tierDir = path.join(colPath, tier)
          if (!fs.existsSync(tierDir)) continue
          const framesReady = [0, 1, 2, 3, 4, 5, 6, 7].every((i) =>
            fs.existsSync(path.join(tierDir, `frame_${String(i).padStart(2, "0")}.webp`)),
          )
          if (framesReady) sizeTiers.push(tier)
        }
        if (sizeTiers.length > 0) {
          colorMap[colEntry.name] = { sizeTiers, frameCount: 8 }
        }
      }
      if (Object.keys(colorMap).length > 0) {
        variants[prodEntry.name] = colorMap
      }
    }
  }

  const legacyAssets: Record<string, Record<string, string[]>> = {}
  for (const prodDir of fs.readdirSync(legacyRoot, { withFileTypes: true })) {
    if (!prodDir.isDirectory() || prodDir.name === "shells") continue
    const prodPath = path.join(legacyRoot, prodDir.name)
    const colorMap: Record<string, string[]> = {}
    for (const colDir of fs.readdirSync(prodPath, { withFileTypes: true })) {
      if (!colDir.isDirectory()) continue
      const colPath = path.join(prodPath, colDir.name)
      const skinTones: string[] = []
      for (const skinDir of fs.readdirSync(colPath, { withFileTypes: true })) {
        if (!skinDir.isDirectory()) continue
        const ready = [0, 1, 2, 3, 4, 5, 6, 7].every((i) =>
          fs.existsSync(path.join(colPath, skinDir.name, `frame_${i}.webp`)),
        )
        if (ready) skinTones.push(skinDir.name)
      }
      if (skinTones.length) colorMap[colDir.name] = skinTones.sort()
    }
    if (Object.keys(colorMap).length) legacyAssets[prodDir.name] = colorMap
  }

  const manifest: UnifiedFitPreviewManifest = {
    generated_at: new Date().toISOString(),
    frame_count: 8,
    silhouettes,
    variants,
    legacyAssets,
  }

  fs.writeFileSync(path.join(v2Root, "manifest.json"), JSON.stringify(manifest, null, 2))
  fs.writeFileSync(
    path.join(legacyRoot, "manifest.json"),
    JSON.stringify(
      {
        generated_at: manifest.generated_at,
        frame_count: 8,
        assets: legacyAssets,
        v2: manifest,
      },
      null,
      2,
    ),
  )

  const tsPath = resolveManifestTsPath()
  if (tsPath) {
    fs.writeFileSync(
      tsPath,
      `// Auto-generated by Luxe fitPreviewAssetPipeline\nexport const FIT_PREVIEW_MANIFEST = ${JSON.stringify(legacyAssets, null, 2)} as const\nexport const FIT_PREVIEW_V2_MANIFEST = ${JSON.stringify({ silhouettes, variants }, null, 2)} as const\n`,
    )
  }

  return manifest
}

export async function sliceAndRegisterContactSheet(input: {
  productSlug: string
  color: string
  sizeTier?: FitPreviewSizeTier
  imageBuffer: Buffer
  width?: number
  height?: number
}): Promise<{
  productSlug: string
  colorSlug: string
  sizeTier: FitPreviewSizeTier
  frameUrls: string[]
}> {
  const v2Root = resolveFitPreviewV2Root()
  const safeSlug = slugifyFitSegment(input.productSlug)
  const colorSlug = slugifyFitSegment(input.color)
  const sizeTier: FitPreviewSizeTier =
    input.sizeTier && FIT_SIZE_TIERS.includes(input.sizeTier) ? input.sizeTier : "m"

  if (!safeSlug || !colorSlug) {
    throw new Error("Valid productSlug and color are required.")
  }

  const outDir = path.join(v2Root, "variants", safeSlug, colorSlug, sizeTier)
  fs.mkdirSync(outDir, { recursive: true })

  const width = input.width ?? CANONICAL_STUDIO_SPEC.frameSizePx.width
  const height = input.height ?? CANONICAL_STUDIO_SPEC.frameSizePx.height
  const meta = await sharp(input.imageBuffer).metadata()
  if (!meta.width || !meta.height) {
    throw new Error("Unable to read contact sheet image dimensions.")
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

    const name = `frame_${String(idx).padStart(2, "0")}.webp`
    await sharp(input.imageBuffer)
      .extract({ left, top, width: extractW, height: extractH })
      .resize(width, height, { fit: "cover", position: "centre" })
      .webp({ quality: 90 })
      .toFile(path.join(outDir, name))
  }

  rebuildUnifiedManifest()

  return {
    productSlug: safeSlug,
    colorSlug,
    sizeTier,
    frameUrls: [0, 1, 2, 3, 4, 5, 6, 7].map(
      (i) =>
        `/fit-preview/variants/${encodeURIComponent(safeSlug)}/${encodeURIComponent(colorSlug)}/${encodeURIComponent(sizeTier)}/frame_${String(i).padStart(2, "0")}.webp`,
    ),
  }
}
