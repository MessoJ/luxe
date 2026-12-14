"use client"

import { useCallback, useMemo, useState } from "react"
import {
  inferBodySizeFromSelections,
  type FitPreviewSizeTier,
} from "../3d/garment-config"
import { getAvailableOptionValues, isVariantInStock } from "../util/inventory"
import {
  findSelectedVariant,
  formatVariantSummary,
  getInitialColorSelection,
  getMissingOptionPrompt,
  isColorOptionTitle,
  orderProductOptions,
  updateProductOptionSelection,
  type ProductVariantTarget,
  type VariantLike,
  type VariantOptionLike,
} from "./variant-selection"

export function useProductVariantSelection<
  TOption extends VariantOptionLike,
  TVariant extends VariantLike,
>({
  product,
  initialVariantId,
}: {
  product: ProductVariantTarget<TOption, TVariant>
  initialVariantId?: string | null
}) {
  const orderedOptions = useMemo(
    () => orderProductOptions(product.options),
    [product.options],
  )

  const defaultSelection = useMemo(
    () => getInitialColorSelection(product, initialVariantId),
    [product, initialVariantId],
  )

  const [selectionState, setSelectionState] = useState<{
    productId: string
    options: Record<string, string>
  } | null>(null)

  const selections = useMemo(
    () =>
      selectionState?.productId === product.id
        ? selectionState.options
        : defaultSelection,
    [defaultSelection, product.id, selectionState],
  )

  const selectOption = useCallback(
    (optionId: string, value: string) => {
      setSelectionState((previous) => {
        const base =
          previous?.productId === product.id
            ? previous.options
            : defaultSelection
        return {
          productId: product.id,
          options: updateProductOptionSelection(
            product,
            orderedOptions,
            base,
            optionId,
            value,
          ),
        }
      })
    },
    [defaultSelection, orderedOptions, product],
  )

  const resetSelection = useCallback(() => {
    setSelectionState({
      productId: product.id,
      options: getInitialColorSelection(product),
    })
  }, [product])

  const selectedVariant = useMemo(
    () => findSelectedVariant(product, orderedOptions, selections),
    [orderedOptions, product, selections],
  )

  const isValidVariant = Boolean(selectedVariant)
  const inStock = isVariantInStock(selectedVariant)

  const availableOptionValues = useMemo(
    () =>
      new Map(
        orderedOptions.map((option) => [
          option.id,
          getAvailableOptionValues(product.variants, selections, option.id),
        ]),
      ),
    [orderedOptions, product.variants, selections],
  )

  const colorOption = useMemo(
    () => orderedOptions.find((opt) => isColorOptionTitle(opt.title)),
    [orderedOptions],
  )
  const activeColor =
    (colorOption ? selections[colorOption.id] : undefined) ??
    colorOption?.values?.[0]?.value ??
    undefined

  const selectedSizeValues = useMemo(
    () =>
      orderedOptions
        .filter((opt) => !isColorOptionTitle(opt.title))
        .map((opt) => selections[opt.id])
        .filter((val): val is string => Boolean(val)),
    [orderedOptions, selections],
  )

  const activeSizeTier: FitPreviewSizeTier = useMemo(
    () => inferBodySizeFromSelections(selectedSizeValues, "m"),
    [selectedSizeValues],
  )

  const variantSummary = useMemo(
    () => formatVariantSummary(orderedOptions, selections),
    [orderedOptions, selections],
  )

  const missingOptionPrompt = useMemo(
    () => getMissingOptionPrompt(orderedOptions, selections, selectedVariant),
    [orderedOptions, selectedVariant, selections],
  )

  return {
    orderedOptions,
    selections,
    selectOption,
    resetSelection,
    selectedVariant,
    isValidVariant,
    inStock,
    availableOptionValues,
    colorOption,
    activeColor,
    selectedSizeValues,
    activeSizeTier,
    variantSummary,
    missingOptionPrompt,
  }
}
