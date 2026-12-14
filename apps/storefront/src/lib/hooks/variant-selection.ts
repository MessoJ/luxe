import { getAvailableOptionValues, isVariantInStock } from "../util/inventory.ts"

export type VariantOptionLike = {
  id: string
  title?: string | null
  values?: { id?: string; value: string }[] | null
}

export type VariantLike = {
  id: string
  inventory_quantity?: number | null
  manage_inventory?: boolean | null
  allow_backorder?: boolean | null
  options?:
    | {
        option_id?: string | null
        value?: string | null
      }[]
    | null
}

export type ProductVariantTarget<
  TOption extends VariantOptionLike = VariantOptionLike,
  TVariant extends VariantLike = VariantLike,
> = {
  id: string
  options?: TOption[] | null
  variants?: TVariant[] | null
}

export function isColorOptionTitle(title?: string | null): boolean {
  return /^(color|colour|shade)$/i.test((title ?? "").trim())
}

function getOptionSortRank(title?: string | null): number {
  const normalized = (title ?? "").trim().toLowerCase()
  if (normalized === "color" || normalized === "colour" || normalized === "shade") {
    return 0
  }
  if (normalized === "band") return 1
  if (normalized === "cup") return 2
  if (normalized === "size") return 3
  return 4
}

/**
 * Standardizes all option pickers across PDPs, Quick-View drawers, and Lookbook pieces
 * so Color / Shade ALWAYS renders first and Band / Cup / Size render second.
 */
export function orderProductOptions<T extends VariantOptionLike>(
  options: readonly T[] | null | undefined,
): T[] {
  if (!options?.length) return []
  return [...options].sort(
    (left, right) => getOptionSortRank(left.title) - getOptionSortRank(right.title),
  )
}

export function optionsAsKeymap(
  variantOptions: VariantLike["options"] | undefined,
): Record<string, string> {
  const map: Record<string, string> = {}
  for (const item of variantOptions ?? []) {
    if (item?.option_id && item.value) {
      map[item.option_id] = item.value
    }
  }
  return map
}

/**
 * Computes initial selections on mount: if `initialVariantId` resolves to a valid variant,
 * uses its full option map; otherwise pre-selects the first available in-stock Color / Shade
 * so the swatch ring, 360° human model, and thumbnails agree immediately on load.
 */
export function getInitialColorSelection<
  TOption extends VariantOptionLike,
  TVariant extends VariantLike,
>(
  product: ProductVariantTarget<TOption, TVariant>,
  initialVariantId?: string | null,
): Record<string, string> {
  const ordered = orderProductOptions(product.options)
  if (!ordered.length) return {}

  if (initialVariantId) {
    const matched = product.variants?.find((v) => v.id === initialVariantId)
    if (matched) {
      const fromUrl = optionsAsKeymap(matched.options)
      if (Object.keys(fromUrl).length > 0) return fromUrl
    }
  }

  const colorOption = ordered.find((opt) => isColorOptionTitle(opt.title))
  if (!colorOption) return {}

  const inStockColors = getAvailableOptionValues(product.variants, {}, colorOption.id)
  const firstInStock = (colorOption.values ?? []).find((v) =>
    inStockColors.has(v.value),
  )?.value
  const fallbackFirst =
    firstInStock ??
    Array.from(inStockColors)[0] ??
    colorOption.values?.[0]?.value

  return fallbackFirst ? { [colorOption.id]: fallbackFirst } : {}
}

/**
 * Updates `optionId` -> `value` while preserving already-chosen size/other options
 * whenever they remain in stock for the newly selected combination (so picking Size XL
 * before switching Color preserves XL if available cleanly).
 */
export function updateProductOptionSelection<
  TOption extends VariantOptionLike,
  TVariant extends VariantLike,
>(
  product: ProductVariantTarget<TOption, TVariant>,
  orderedOptions: readonly TOption[],
  current: Record<string, string | undefined>,
  optionId: string,
  value: string,
): Record<string, string> {
  const next: Record<string, string> = {}
  for (const opt of orderedOptions) {
    const v = opt.id === optionId ? value : current[opt.id]
    if (v) next[opt.id] = v
  }
  next[optionId] = value

  // Validate compatibility of other selected options against stock after applying `optionId = value`
  for (const opt of orderedOptions) {
    if (opt.id === optionId) continue
    const selectedVal = next[opt.id]
    if (!selectedVal) continue
    const available = getAvailableOptionValues(product.variants, next, opt.id)
    if (!available.has(selectedVal)) {
      delete next[opt.id]
    }
  }

  return next
}

export function findSelectedVariant<
  TOption extends VariantOptionLike,
  TVariant extends VariantLike,
>(
  product: ProductVariantTarget<TOption, TVariant>,
  orderedOptions: readonly TOption[],
  selections: Record<string, string | undefined>,
): TVariant | undefined {
  const variants = product.variants ?? []
  if (!variants.length) return undefined

  if (!orderedOptions.length) {
    return variants.find(isVariantInStock) ?? variants[0]
  }

  const allSelected = orderedOptions.every((opt) => Boolean(selections[opt.id]))
  if (!allSelected) return undefined

  return variants.find((variant) =>
    orderedOptions.every((opt) =>
      (variant.options ?? []).some(
        (candidate) =>
          candidate?.option_id === opt.id &&
          candidate.value === selections[opt.id],
      ),
    ),
  )
}

export function formatVariantSummary(
  orderedOptions: readonly VariantOptionLike[],
  selections: Record<string, string | undefined>,
): string {
  return orderedOptions
    .map((opt) => selections[opt.id])
    .filter((val): val is string => Boolean(val))
    .join(" · ")
}

export function getMissingOptionPrompt(
  orderedOptions: readonly VariantOptionLike[],
  selections: Record<string, string | undefined>,
  selectedVariant?: VariantLike,
): string | null {
  const missing = orderedOptions.find((opt) => !selections[opt.id])
  if (missing) {
    const title = (missing.title ?? "").trim().toLowerCase()
    if (title === "shade") return "Select a shade"
    if (title === "color" || title === "colour") return "Select a colour"
    if (title === "band") return "Select a band size"
    if (title === "cup") return "Select a cup size"
    return "Select a size"
  }
  if (!selectedVariant) return "Select available options"
  if (!isVariantInStock(selectedVariant)) return "This size is unavailable"
  return null
}
