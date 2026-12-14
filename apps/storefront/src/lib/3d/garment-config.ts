import {
  FIT_PREVIEW_MANIFEST,
  FIT_PREVIEW_V2_MANIFEST,
} from "../fit-preview-manifest.generated.ts"
import { getStoreImageUrl } from "../util/get-store-image-url.ts"

export type FitPreviewCategory = "full_set" | "upper_only" | "lower_only"
export type FitPreviewSkinTone = "Warm Brown" | "Deep" | "Tan" | "Fair"
export type FitPreviewSizeTier = "xs-s" | "m" | "l-xl" | "xxl"

export const FIT_SILHOUETTES = [
  "seamless_bra",
  "lace_bra",
  "bralette",
  "boob_tape",
  "pajama_top",
  "seamless_brief",
  "lace_bikini",
  "thong",
  "g_string",
  "boyshort",
  "boxer_short",
  "pajama_bottom",
  "lingerie_set",
  "pajama_set",
  "none",
] as const

export type FitSilhouette = (typeof FIT_SILHOUETTES)[number]

export type Garment3dCoverage =
  | "upper_half"
  | "lower_half"
  | "upper_only"
  | "lower_only"
  | "full_set"

export type Garment3dType =
  | "auto"
  | "bra"
  | "bralette"
  | "panty"
  | "thong"
  | "short"
  | "pajama_set"
  | "lounge_top"
  | "robe_set"
  | "tape_kit"

export type Garment3dFabric =
  | "seamless_matte"
  | "satin_sheen"
  | "floral_lace"
  | "cotton_rib"
  | "flannel_tartan"

export type MannequinSkinTone =
  | "warm-brown"
  | "deep"
  | "tan"
  | "fair"
  | "espresso"
  | "cocoa"
  | "caramel"
  | "honey"

export type Garment3dConfig = {
  enabled: boolean
  fit_silhouette: FitSilhouette
  coverage: Garment3dCoverage
  garment_type: Garment3dType
  fabric: Garment3dFabric
  color_overrides: Record<string, string>
}

export type FitPreviewPieceBadge = {
  productId?: string
  productSlug?: string
  label: string
  fitSilhouette?: FitSilhouette
  category?: FitPreviewCategory | Garment3dCoverage
  fabric?: Garment3dFabric
  colorName: string
  colorHex: string
}

export type UnifiedManifestClient = {
  silhouettes: Record<
    string,
    {
      sizeTiers: readonly string[]
      hasUpperMask: boolean
      hasLowerMask: boolean
      frameCount: number
    }
  >
  variants: Record<
    string,
    Record<
      string,
      {
        sizeTiers: readonly string[]
        frameCount: number
      }
    >
  >
}

export const FIT_PREVIEW_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315] as const
export const FIT_SIZE_TIERS: FitPreviewSizeTier[] = ["xs-s", "m", "l-xl", "xxl"]

export const BODY_SIZE_OPTIONS: {
  key: FitPreviewSizeTier
  shortLabel: string
  hint: string
}[] = [
  { key: "xs-s", shortLabel: "XS/S", hint: "Petite · 30–32 · XS/S" },
  { key: "m", shortLabel: "M", hint: "Regular · 34–36 · M" },
  { key: "l-xl", shortLabel: "L/XL", hint: "Curvy · 38–40 · L/XL" },
  { key: "xxl", shortLabel: "XXL", hint: "Plus · 42+ · XXL" },
]

export const SKIN_TONES: {
  key: FitPreviewSkinTone
  slug: string
  hex: string
  rgbShift: [number, number, number]
}[] = [
  { key: "Warm Brown", slug: "warm-brown", hex: "#764C38", rgbShift: [1, 1, 1] },
  { key: "Deep", slug: "deep", hex: "#4D3124", rgbShift: [0.66, 0.63, 0.64] },
  { key: "Tan", slug: "tan", hex: "#A8704B", rgbShift: [1.11, 1.07, 1.01] },
  { key: "Fair", slug: "fair", hex: "#CE9B75", rgbShift: [1.19, 1.2, 1.26] },
]

export const DEFAULT_COLOR_HEX_MAP: Record<string, string> = {
  Black: "#171618",
  "Midnight Black": "#121216",
  Cocoa: "#5B3B2B",
  Espresso: "#3F291E",
  Caramel: "#B47548",
  "Warm Nude": "#C9A183",
  Nude: "#CCA488",
  "Dusty Rose": "#C38A8E",
  Blush: "#DDB1AC",
  Champagne: "#DFC9AA",
  Ivory: "#EFE9DD",
  "Heather Grey": "#8E9095",
  Burgundy: "#632030",
  "Crimson Tartan": "#7F1D24",
}

export function slugifyFitSegment(value: string | null | undefined): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

export function toFitPreviewCategory(
  coverage: Garment3dCoverage | string | null | undefined,
): FitPreviewCategory {
  if (coverage === "full_set") return "full_set"
  if (coverage === "upper_half" || coverage === "upper_only") return "upper_only"
  return "lower_only"
}

export function normalizeSkinTone(
  input: string | null | undefined,
): FitPreviewSkinTone {
  const slug = slugifyFitSegment(input)
  if (slug === "deep" || slug === "espresso") return "Deep"
  if (slug === "tan" || slug === "caramel") return "Tan"
  if (slug === "fair" || slug === "honey") return "Fair"
  return "Warm Brown"
}

export function resolveColorHex(
  colorName: string | null | undefined,
  overrides?: Record<string, string> | null,
): string {
  if (!colorName) return "#3F291E"
  const normalized = colorName.trim()
  if (overrides?.[normalized]) return overrides[normalized]
  if (DEFAULT_COLOR_HEX_MAP[normalized]) return DEFAULT_COLOR_HEX_MAP[normalized]

  const lower = normalized.toLowerCase()
  const matched = Object.entries(DEFAULT_COLOR_HEX_MAP).find(
    ([key]) => key.toLowerCase() === lower,
  )
  if (matched) return matched[1]

  if (lower.includes("black") || lower.includes("onyx")) return "#171618"
  if (lower.includes("white") || lower.includes("ivory") || lower.includes("cream")) return "#EFE9DD"
  if (lower.includes("burgundy") || lower.includes("wine") || lower.includes("red") || lower.includes("crimson")) return "#6F1D2B"
  if (lower.includes("rose") || lower.includes("pink") || lower.includes("blush")) return "#C68D92"
  if (lower.includes("espresso") || lower.includes("cocoa") || lower.includes("brown") || lower.includes("choco")) return "#4C3124"
  if (lower.includes("caramel") || lower.includes("bronze") || lower.includes("tan")) return "#B47548"
  if (lower.includes("champagne") || lower.includes("gold") || lower.includes("beige") || lower.includes("nude")) return "#D2B295"
  if (lower.includes("grey") || lower.includes("gray") || lower.includes("slate")) return "#8E9095"
  if (lower.includes("navy") || lower.includes("blue")) return "#24354F"
  if (lower.includes("emerald") || lower.includes("green")) return "#23493B"
  return "#5B3B2B"
}

export function resolveProductGarment3d(product: {
  title?: string | null
  handle?: string | null
  categories?: { handle?: string | null; name?: string | null }[] | null
  metadata?: unknown
}): Garment3dConfig {
  const metadata =
    product.metadata &&
    typeof product.metadata === "object" &&
    !Array.isArray(product.metadata)
      ? (product.metadata as Record<string, unknown>)
      : null

  const rawStored =
    metadata?.garment_3d &&
    typeof metadata.garment_3d === "object" &&
    !Array.isArray(metadata.garment_3d)
      ? (metadata.garment_3d as Partial<Garment3dConfig>)
      : null

  const text = [
    product.title ?? "",
    product.handle ?? "",
    ...(product.categories ?? []).map((cat) => `${cat.handle ?? ""} ${cat.name ?? ""}`),
  ]
    .join(" ")
    .toLowerCase()

  let inferredSilhouette: FitSilhouette = "seamless_brief"
  let inferredType: Garment3dType = "panty"
  let inferredCoverage: Garment3dCoverage = "lower_only"
  let inferredFabric: Garment3dFabric = "seamless_matte"
  let inferredEnabled = true

  if (/period|care-package|gift-box|night-in-package|package/.test(text) && !/pajama/.test(text)) {
    inferredSilhouette = "none"
    inferredType = "auto"
    inferredCoverage = "full_set"
    inferredFabric = "satin_sheen"
    inferredEnabled = false
  } else if (/boxer/.test(text)) {
    inferredSilhouette = "boxer_short"
    inferredType = "short"
    inferredCoverage = "lower_only"
    inferredFabric = /rib|cotton|modal/.test(text) ? "cotton_rib" : "seamless_matte"
  } else if (/boy\s?short|boyshort|boy-short/.test(text)) {
    inferredSilhouette = "boyshort"
    inferredType = "short"
    inferredCoverage = "lower_only"
    inferredFabric = /rib|cotton|modal/.test(text) ? "cotton_rib" : "seamless_matte"
  } else if (/pajama|robe|sleepwear/.test(text)) {
    inferredSilhouette = "pajama_set"
    inferredType = /robe/.test(text) ? "robe_set" : "pajama_set"
    inferredCoverage = "full_set"
    inferredFabric = /tartan/.test(text) ? "flannel_tartan" : "satin_sheen"
  } else if (/tape|nipple/.test(text)) {
    inferredSilhouette = "boob_tape"
    inferredType = "tape_kit"
    inferredCoverage = "upper_only"
    inferredFabric = "seamless_matte"
  } else if (/bralette/.test(text)) {
    inferredSilhouette = "bralette"
    inferredType = "bralette"
    inferredCoverage = "upper_only"
    inferredFabric = /lace/.test(text) ? "floral_lace" : "seamless_matte"
  } else if (/\bbra\b|bras/.test(text)) {
    inferredSilhouette = /lace/.test(text) ? "lace_bra" : "seamless_bra"
    inferredType = "bra"
    inferredCoverage = "upper_only"
    inferredFabric = /lace/.test(text) ? "floral_lace" : "seamless_matte"
  } else if (/g-string|gstring/.test(text)) {
    inferredSilhouette = "g_string"
    inferredType = "thong"
    inferredCoverage = "lower_only"
    inferredFabric = /lace/.test(text) ? "floral_lace" : "seamless_matte"
  } else if (/thong/.test(text)) {
    inferredSilhouette = "thong"
    inferredType = "thong"
    inferredCoverage = "lower_only"
    inferredFabric = /lace/.test(text) ? "floral_lace" : /rib|cotton/.test(text) ? "cotton_rib" : "seamless_matte"
  } else if (/lace/.test(text) && /bikini|panty|panties|brief/.test(text)) {
    inferredSilhouette = "lace_bikini"
    inferredType = "panty"
    inferredCoverage = "lower_only"
    inferredFabric = "floral_lace"
  } else if (/\bset\b|bundle/.test(text)) {
    inferredSilhouette = "lingerie_set"
    inferredType = "pajama_set"
    inferredCoverage = "full_set"
    inferredFabric = /lace/.test(text) ? "floral_lace" : "seamless_matte"
  } else {
    inferredSilhouette = "seamless_brief"
    inferredType = "panty"
    inferredCoverage = "lower_only"
    inferredFabric = /rib|cotton/.test(text) ? "cotton_rib" : "seamless_matte"
  }

  const effectiveType =
    rawStored?.garment_type && rawStored.garment_type !== "auto"
      ? rawStored.garment_type
      : inferredType

  return {
    enabled: rawStored?.enabled ?? inferredEnabled,
    fit_silhouette: rawStored?.fit_silhouette ?? inferredSilhouette,
    coverage: rawStored?.coverage ?? inferredCoverage,
    garment_type: effectiveType,
    fabric: rawStored?.fabric ?? inferredFabric,
    color_overrides:
      rawStored?.color_overrides && typeof rawStored.color_overrides === "object"
        ? rawStored.color_overrides
        : {},
  }
}

export function inferBodySizeFromSelections(
  values: (string | null | undefined)[],
  fallback: FitPreviewSizeTier = "m",
): FitPreviewSizeTier {
  const cleaned = values
    .map((v) => v?.trim().toLowerCase() ?? "")
    .filter(Boolean)
  if (!cleaned.length) return fallback

  // Support combined Band + Cup tokens like ["34", "B"] -> "34b" or "38d"
  const joined = cleaned.join("")
  if (/(30|32)[a-d]|34[ab]\b/.test(joined)) return "xs-s"
  if (/34[cd]|36[a-d]/.test(joined)) return "m"
  if (/(38|40)[a-z]*/.test(joined)) return "l-xl"
  if (/(42|44|xxl|2xl|3xl)/.test(joined)) return "xxl"

  for (const val of cleaned) {
    if (/^(42|44|xxl|2xl|3xl|plus)$/.test(val)) return "xxl"
    if (/^(l|xl|l\/xl|curvy|38|40)$/.test(val)) return "l-xl"
    if (/^(m|medium|regular|one size|34|36)$/.test(val)) return "m"
    if (/^(xxs|xs|s|xs\/s|petite|28|30|32)$/.test(val)) return "xs-s"
  }
  return fallback
}

export type OpticalZoomProfile = {
  scale: number
  translateYPercent: number
}

export function getOpticalZoomForCategory(
  category: FitPreviewCategory,
  isUnbrokenFullTorso: boolean,
): OpticalZoomProfile {
  if (!isUnbrokenFullTorso || category === "full_set") {
    return { scale: 1, translateYPercent: 0 }
  }
  if (category === "upper_only") {
    return { scale: 1.56, translateYPercent: 18 }
  }
  return { scale: 1.52, translateYPercent: -20 }
}

const SOLID_SEAMLESS_SILHOUETTES = new Set<FitSilhouette>([
  "seamless_bra",
  "seamless_brief",
])

const LACE_SILHOUETTES = new Set<FitSilhouette>([
  "lace_bra",
  "bralette",
  "lace_bikini",
])

export type StrictFitPreviewResolution =
  | {
      mode: "variant_turntable"
      frames: string[]
      sizeTier: FitPreviewSizeTier
      isFullTorso: boolean
    }
  | {
      mode: "neutral_silhouette"
      silhouetteId: string
      sizeTier: FitPreviewSizeTier
      baseFrames: string[]
      isFullTorso: boolean
    }
  | {
      mode: "gallery"
    }

function hasPatternedFinish(
  colorName: string | undefined,
  fabric?: Garment3dFabric,
): boolean {
  if (fabric === "flannel_tartan") return true
  const slug = slugifyFitSegment(colorName)
  return slug.includes("tartan") || slug.includes("plaid")
}

/**
 * Strictly matches product silhouettes and colorway assets against verified
 * unbroken studio templates. Never maps mismatched cuts (thong/lace/boyshort/pajama)
 * onto unrelated silhouettes—falls back cleanly to studio gallery photos instead.
 */
export function resolveStrictFitPreviewSource(input: {
  productId: string
  productSlug?: string
  fitSilhouette?: FitSilhouette
  fabric?: Garment3dFabric
  category: FitPreviewCategory
  selectedColor: string
  selectedSizeTier?: FitPreviewSizeTier
  pieces?: FitPreviewPieceBadge[]
  v2Manifest?: UnifiedManifestClient
}): StrictFitPreviewResolution {
  const v2: UnifiedManifestClient =
    input.v2Manifest ?? (FIT_PREVIEW_V2_MANIFEST as unknown as UnifiedManifestClient)
  const sizeTier: FitPreviewSizeTier = input.selectedSizeTier ?? "m"

  if (input.fitSilhouette === "none") {
    return { mode: "gallery" }
  }

  // 1. Dedicated verified variant 360° turntable shoot (`variants/{productSlug}/{color}/{sizeTier}`)
  const candidateKeys = [
    slugifyFitSegment(input.productSlug),
    slugifyFitSegment(input.productId),
  ].filter(Boolean)
  const colorSlug = slugifyFitSegment(input.selectedColor)

  for (const key of candidateKeys) {
    const varEntry = v2.variants[key]?.[colorSlug]
    if (varEntry && varEntry.sizeTiers.length > 0) {
      const tier = varEntry.sizeTiers.includes(sizeTier)
        ? sizeTier
        : varEntry.sizeTiers.includes("m")
          ? "m"
          : (varEntry.sizeTiers[0] as FitPreviewSizeTier)
      return {
        mode: "variant_turntable",
        sizeTier: tier,
        isFullTorso:
          input.fitSilhouette === "lingerie_set" ||
          input.fitSilhouette === "pajama_set" ||
          input.category === "full_set",
        frames: FIT_PREVIEW_ANGLES.map(
          (_, i) =>
            `/fit-preview/variants/${encodeURIComponent(key)}/${encodeURIComponent(colorSlug)}/${encodeURIComponent(tier)}/frame_${String(i).padStart(2, "0")}.webp`,
        ),
      }
    }
  }

  const isSinglePieceBoyshort =
    (input.fitSilhouette === "boyshort" || input.fitSilhouette === "boxer_short") &&
    Boolean(v2.silhouettes.boyshort)
  const effectivePieceList =
    input.pieces && input.pieces.length >= 2 && input.category === "full_set"
      ? input.pieces
      : null

  // 2. Multi-piece sets in full_set view use `seamless_set` or `lace_set` when all pieces match that neutral template
  if (effectivePieceList) {
    const allPiecesAreSeamlessSolid = effectivePieceList.every((piece) => {
      const sil = piece.fitSilhouette
      return (
        sil &&
        SOLID_SEAMLESS_SILHOUETTES.has(sil) &&
        !hasPatternedFinish(piece.colorName, piece.fabric)
      )
    })
    if (allPiecesAreSeamlessSolid && v2.silhouettes.seamless_set) {
      const avail = v2.silhouettes.seamless_set.sizeTiers
      const tier = avail.includes(sizeTier)
        ? sizeTier
        : avail.includes("m")
          ? "m"
          : (avail[0] as FitPreviewSizeTier)
      return {
        mode: "neutral_silhouette",
        silhouetteId: "seamless_set",
        sizeTier: tier,
        isFullTorso: true,
        baseFrames: FIT_PREVIEW_ANGLES.map(
          (_, i) =>
            `/fit-preview/silhouettes/seamless_set/${tier}/frame_${String(i).padStart(2, "0")}.webp`,
        ),
      }
    }

    const allPiecesAreLace = effectivePieceList.every((piece) => {
      const sil = piece.fitSilhouette
      return sil && LACE_SILHOUETTES.has(sil)
    })
    if (allPiecesAreLace && v2.silhouettes.lace_set) {
      const avail = v2.silhouettes.lace_set.sizeTiers
      const tier = avail.includes(sizeTier)
        ? sizeTier
        : avail.includes("m")
          ? "m"
          : (avail[0] as FitPreviewSizeTier)
      return {
        mode: "neutral_silhouette",
        silhouetteId: "lace_set",
        sizeTier: tier,
        isFullTorso: true,
        baseFrames: FIT_PREVIEW_ANGLES.map(
          (_, i) =>
            `/fit-preview/silhouettes/lace_set/${tier}/frame_${String(i).padStart(2, "0")}.webp`,
        ),
      }
    }
    return { mode: "gallery" }
  }

  // 3. Single-piece strict silhouette lookup
  const sil =
    input.fitSilhouette ??
    (input.category === "upper_only" ? "seamless_bra" : "seamless_brief")

  if (hasPatternedFinish(input.selectedColor, input.fabric)) {
    return { mode: "gallery" }
  }

  if (sil === "boxer_short" && v2.silhouettes.boxer_short) {
    const avail = v2.silhouettes.boxer_short.sizeTiers
    const tier = avail.includes(sizeTier)
      ? sizeTier
      : avail.includes("m")
        ? "m"
        : (avail[0] as FitPreviewSizeTier)
    return {
      mode: "neutral_silhouette",
      silhouetteId: "boxer_short",
      sizeTier: tier,
      isFullTorso: false,
      baseFrames: FIT_PREVIEW_ANGLES.map(
        (_, i) =>
          `/fit-preview/silhouettes/boxer_short/${tier}/frame_${String(i).padStart(2, "0")}.webp`,
      ),
    }
  }

  if ((sil === "boyshort" || sil === "boxer_short" || isSinglePieceBoyshort) && v2.silhouettes.boyshort) {
    const avail = v2.silhouettes.boyshort.sizeTiers
    const tier = avail.includes(sizeTier)
      ? sizeTier
      : avail.includes("m")
        ? "m"
        : (avail[0] as FitPreviewSizeTier)
    return {
      mode: "neutral_silhouette",
      silhouetteId: "boyshort",
      sizeTier: tier,
      isFullTorso: false,
      baseFrames: FIT_PREVIEW_ANGLES.map(
        (_, i) =>
          `/fit-preview/silhouettes/boyshort/${tier}/frame_${String(i).padStart(2, "0")}.webp`,
      ),
    }
  }

  if (SOLID_SEAMLESS_SILHOUETTES.has(sil) && v2.silhouettes.seamless_set) {
    const avail = v2.silhouettes.seamless_set.sizeTiers
    const tier = avail.includes(sizeTier)
      ? sizeTier
      : avail.includes("m")
        ? "m"
        : (avail[0] as FitPreviewSizeTier)
    return {
      mode: "neutral_silhouette",
      silhouetteId: "seamless_set",
      sizeTier: tier,
      isFullTorso: true,
      baseFrames: FIT_PREVIEW_ANGLES.map(
        (_, i) =>
          `/fit-preview/silhouettes/seamless_set/${tier}/frame_${String(i).padStart(2, "0")}.webp`,
      ),
    }
  }

  if (LACE_SILHOUETTES.has(sil) && v2.silhouettes.lace_set) {
    const avail = v2.silhouettes.lace_set.sizeTiers
    const tier = avail.includes(sizeTier)
      ? sizeTier
      : avail.includes("m")
        ? "m"
        : (avail[0] as FitPreviewSizeTier)
    return {
      mode: "neutral_silhouette",
      silhouetteId: "lace_set",
      sizeTier: tier,
      isFullTorso: true,
      baseFrames: FIT_PREVIEW_ANGLES.map(
        (_, i) =>
          `/fit-preview/silhouettes/lace_set/${tier}/frame_${String(i).padStart(2, "0")}.webp`,
      ),
    }
  }

  const directSilEntry = v2.silhouettes[sil]
  if (directSilEntry && directSilEntry.sizeTiers.length > 0) {
    const avail = directSilEntry.sizeTiers
    const tier = avail.includes(sizeTier)
      ? sizeTier
      : avail.includes("m")
        ? "m"
        : (avail[0] as FitPreviewSizeTier)
    return {
      mode: "neutral_silhouette",
      silhouetteId: sil,
      sizeTier: tier,
      isFullTorso: sil === "lingerie_set" || sil === "pajama_set",
      baseFrames: FIT_PREVIEW_ANGLES.map(
        (_, i) =>
          `/fit-preview/silhouettes/${encodeURIComponent(sil)}/${tier}/frame_${String(i).padStart(2, "0")}.webp`,
      ),
    }
  }

  return { mode: "gallery" }
}

export function hasVerified360FitAssets(
  input: Parameters<typeof resolveStrictFitPreviewSource>[0],
): boolean {
  return resolveStrictFitPreviewSource(input).mode !== "gallery"
}

/** Legacy path scan kept for existing Admin upload endpoints & tests */
export function resolveFitPreviewSequence(input: {
  productId: string
  lookId?: string
  selectedColor: string
  selectedSkinTone: FitPreviewSkinTone
  manifest?: Record<string, readonly string[] | Record<string, readonly string[]>>
}): {
  mode: "turntable" | "fallback"
  frames: string[]
  resolvedSkinToneSlug: string
} {
  const manifest = (input.manifest ?? FIT_PREVIEW_MANIFEST) as Record<
    string,
    Record<string, readonly string[]>
  >
  const skinSlug = slugifyFitSegment(input.selectedSkinTone)
  const colorSlug = slugifyFitSegment(input.selectedColor)
  const productTones = manifest[input.productId]?.[colorSlug] ?? []
  if (productTones.length > 0) {
    const targetTone = productTones.includes(skinSlug)
      ? skinSlug
      : productTones[0]
    return {
      mode: "turntable",
      resolvedSkinToneSlug: targetTone,
      frames: FIT_PREVIEW_ANGLES.map(
        (_, i) =>
          `/assets/fit-preview/${encodeURIComponent(input.productId)}/${encodeURIComponent(colorSlug)}/${encodeURIComponent(targetTone)}/frame_${i}.webp`,
      ),
    }
  }
  return { mode: "fallback", resolvedSkinToneSlug: skinSlug, frames: [] }
}

export function extractProductCarouselImages(product: {
  title?: string | null
  thumbnail?: string | null
  images?: { url?: string | null }[] | null
  variants?: {
    images?: { url?: string | null }[] | null
    options?: { value?: string | null }[] | null
  }[] | null
}, selectedColor?: string): { url: string; alt: string }[] {
  const seen = new Set<string>()
  const ordered: { url: string; alt: string }[] = []

  const pushUrl = (raw: string | null | undefined, alt: string) => {
    if (!raw) return
    const resolved = getStoreImageUrl(raw) ?? raw
    if (seen.has(resolved)) return
    seen.add(resolved)
    ordered.push({ url: resolved, alt })
  }

  const normalizedColor = selectedColor?.trim().toLowerCase()
  if (normalizedColor) {
    for (const variant of product.variants ?? []) {
      const matchesColor = (variant.options ?? []).some(
        (opt) => opt.value?.trim().toLowerCase() === normalizedColor,
      )
      if (!matchesColor) continue
      for (const img of variant.images ?? []) {
        pushUrl(img.url, `${product.title ?? "Product"} in ${selectedColor}`)
      }
    }
  }

  for (const img of product.images ?? []) {
    pushUrl(img.url, product.title ?? "Studio product view")
  }
  pushUrl(product.thumbnail, product.title ?? "Studio product view")

  return ordered
}
