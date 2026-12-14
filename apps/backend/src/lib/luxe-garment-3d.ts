import { z } from "@medusajs/framework/zod"

export const GARMENT_3D_COVERAGES = [
  "upper_half",
  "lower_half",
  "upper_only",
  "lower_only",
  "full_set",
] as const

export type FitPreviewCategory = "full_set" | "upper_only" | "lower_only"

export function toFitPreviewCategory(
  coverage: string | null | undefined,
): FitPreviewCategory {
  if (coverage === "full_set") return "full_set"
  if (coverage === "upper_half" || coverage === "upper_only") return "upper_only"
  return "lower_only"
}

export function slugifyFitSegment(value: string | null | undefined): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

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

export const FIT_SIZE_TIERS = ["xs-s", "m", "l-xl", "xxl"] as const
export type FitPreviewSizeTier = (typeof FIT_SIZE_TIERS)[number]

export const GARMENT_3D_TYPES = [
  "auto",
  "bra",
  "bralette",
  "panty",
  "thong",
  "short",
  "pajama_set",
  "lounge_top",
  "robe_set",
  "tape_kit",
] as const

export const GARMENT_3D_FABRICS = [
  "seamless_matte",
  "satin_sheen",
  "floral_lace",
  "cotton_rib",
  "flannel_tartan",
] as const

export type Garment3dCoverage = (typeof GARMENT_3D_COVERAGES)[number]
export type Garment3dType = (typeof GARMENT_3D_TYPES)[number]
export type Garment3dFabric = (typeof GARMENT_3D_FABRICS)[number]

export const Garment3dConfigSchema = z.object({
  enabled: z.boolean().default(true),
  fit_silhouette: z.enum(FIT_SILHOUETTES).default("seamless_brief"),
  coverage: z.enum(GARMENT_3D_COVERAGES).default("lower_only"),
  garment_type: z.enum(GARMENT_3D_TYPES).default("auto"),
  fabric: z.enum(GARMENT_3D_FABRICS).default("seamless_matte"),
  color_overrides: z
    .record(
      z.string().min(1).max(60),
      z.string().regex(/^#[0-9a-fA-F]{6}$/),
    )
    .default({}),
})

export type Garment3dConfig = z.infer<typeof Garment3dConfigSchema>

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

export function resolveColorHex(
  colorName: string,
  overrides?: Record<string, string> | null,
): string {
  const normalized = colorName.trim()
  if (overrides?.[normalized]) {
    return overrides[normalized]
  }
  const direct = DEFAULT_COLOR_HEX_MAP[normalized]
  if (direct) return direct

  const lower = normalized.toLowerCase()
  const matched = Object.entries(DEFAULT_COLOR_HEX_MAP).find(
    ([name]) => name.toLowerCase() === lower,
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

type ProductLike = {
  title?: string | null
  handle?: string | null
  categories?: { handle?: string | null; name?: string | null }[] | null
  metadata?: Record<string, unknown> | null
}

export function resolveProductGarment3d(product: ProductLike): Garment3dConfig {
  const rawStored =
    product.metadata &&
    typeof product.metadata === "object" &&
    !Array.isArray(product.metadata)
      ? product.metadata.garment_3d
      : undefined

  const text = [
    product.title ?? "",
    product.handle ?? "",
    ...(product.categories ?? []).map((cat) => `${cat.handle ?? ""} ${cat.name ?? ""}`),
  ]
    .join(" ")
    .toLowerCase()

  let inferredSilhouette: FitSilhouette = "seamless_brief"
  let inferredType: Garment3dType = "panty"
  let inferredCoverage: Garment3dCoverage = "lower_half"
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
    inferredCoverage = "lower_half"
    inferredFabric = /rib|cotton|modal/.test(text) ? "cotton_rib" : "seamless_matte"
  } else if (/boy\s?short|boyshort|boy-short/.test(text)) {
    inferredSilhouette = "boyshort"
    inferredType = "short"
    inferredCoverage = "lower_half"
    inferredFabric = /rib|cotton|modal/.test(text) ? "cotton_rib" : "seamless_matte"
  } else if (/pajama|robe|sleepwear/.test(text)) {
    inferredSilhouette = "pajama_set"
    inferredType = /robe/.test(text) ? "robe_set" : "pajama_set"
    inferredCoverage = "full_set"
    inferredFabric = /tartan/.test(text) ? "flannel_tartan" : "satin_sheen"
  } else if (/tape|nipple/.test(text)) {
    inferredSilhouette = "boob_tape"
    inferredType = "tape_kit"
    inferredCoverage = "upper_half"
    inferredFabric = "seamless_matte"
  } else if (/bralette/.test(text)) {
    inferredSilhouette = "bralette"
    inferredType = "bralette"
    inferredCoverage = "upper_half"
    inferredFabric = /lace/.test(text) ? "floral_lace" : "seamless_matte"
  } else if (/\bbra\b|bras/.test(text)) {
    inferredSilhouette = /lace/.test(text) ? "lace_bra" : "seamless_bra"
    inferredType = "bra"
    inferredCoverage = "upper_half"
    inferredFabric = /lace/.test(text) ? "floral_lace" : "seamless_matte"
  } else if (/g-string|gstring/.test(text)) {
    inferredSilhouette = "g_string"
    inferredType = "thong"
    inferredCoverage = "lower_half"
    inferredFabric = /lace/.test(text) ? "floral_lace" : "seamless_matte"
  } else if (/thong/.test(text)) {
    inferredSilhouette = "thong"
    inferredType = "thong"
    inferredCoverage = "lower_half"
    inferredFabric = /lace/.test(text) ? "floral_lace" : /rib|cotton/.test(text) ? "cotton_rib" : "seamless_matte"
  } else if (/lace/.test(text) && /bikini|panty|panties|brief/.test(text)) {
    inferredSilhouette = "lace_bikini"
    inferredType = "panty"
    inferredCoverage = "lower_half"
    inferredFabric = "floral_lace"
  } else if (/\bset\b|bundle/.test(text)) {
    inferredSilhouette = "lingerie_set"
    inferredType = "pajama_set"
    inferredCoverage = "full_set"
    inferredFabric = /lace/.test(text) ? "floral_lace" : "seamless_matte"
  } else {
    inferredSilhouette = "seamless_brief"
    inferredType = "panty"
    inferredCoverage = "lower_half"
    inferredFabric = /rib|cotton/.test(text) ? "cotton_rib" : "seamless_matte"
  }

  const fallback: Garment3dConfig = {
    enabled: inferredEnabled,
    fit_silhouette: inferredSilhouette,
    coverage: inferredCoverage,
    garment_type: inferredType,
    fabric: inferredFabric,
    color_overrides: {},
  }

  if (!rawStored || typeof rawStored !== "object") {
    return fallback
  }

  const parsed = Garment3dConfigSchema.safeParse({
    ...fallback,
    ...rawStored,
  })
  return parsed.success ? parsed.data : fallback
}

