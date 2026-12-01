type InventoryVariant = {
  manage_inventory?: boolean | null
  allow_backorder?: boolean | null
  inventory_quantity?: number | null
}

type VariantOption = {
  option_id?: string | null
  value?: string | null
} | null

type VariantWithOptions = InventoryVariant & {
  options?: VariantOption[] | null
}

export const isVariantInStock = (
  variant: InventoryVariant | undefined
) =>
  !!variant &&
  (!variant.manage_inventory ||
    !!variant.allow_backorder ||
    (variant.inventory_quantity ?? 0) > 0)

export const getAvailableOptionValues = (
  variants: VariantWithOptions[] | null | undefined,
  selectedOptions: Record<string, string | undefined>,
  optionId: string
) =>
  new Set(
    (variants ?? []).flatMap((variant) => {
      if (!isVariantInStock(variant)) {
        return []
      }

      const variantOptions = variant.options ?? []
      const matchesOtherSelections = variantOptions.every((option) => {
        if (!option || !option.option_id || option.option_id === optionId) {
          return true
        }

        const selectedValue = selectedOptions[option.option_id]
        return selectedValue === undefined || selectedValue === option.value
      })
      const value = variantOptions.find(
        (option) => option?.option_id === optionId
      )?.value

      return matchesOtherSelections && value ? [value] : []
    })
  )
