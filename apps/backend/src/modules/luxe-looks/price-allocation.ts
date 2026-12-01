import { MedusaError } from "@medusajs/framework/utils"

export type BundlePriceItem = {
  id: string
  quantity: number
  unitPrice: number
}

export function allocateBundlePrice(
  bundlePrice: number,
  items: BundlePriceItem[],
): number[] {
  if (
    !Number.isSafeInteger(bundlePrice) ||
    bundlePrice < 0 ||
    items.length === 0 ||
    items.some(
      (item) =>
        !Number.isSafeInteger(item.quantity) ||
        item.quantity < 1 ||
        !Number.isSafeInteger(item.unitPrice) ||
        item.unitPrice < 0,
    )
  ) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Bundle pricing inputs must be non-negative whole KES amounts.",
    )
  }

  const weightTotal = items.reduce(
    (total, item) => total + item.quantity * item.unitPrice,
    0,
  )
  if (weightTotal <= 0) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Bundle components must have a positive combined retail price.",
    )
  }

  const shares = items.map((item, index) => {
    const exactShare = (bundlePrice * item.quantity * item.unitPrice) / weightTotal
    const allocatedTotal = Math.floor(exactShare)
    return {
      index,
      quantity: item.quantity,
      allocatedTotal,
      remainder: exactShare - allocatedTotal,
    }
  })

  let remainder = bundlePrice - shares.reduce((total, share) => total + share.allocatedTotal, 0)
  const ranked = [...shares].sort(
    (left, right) =>
      right.remainder - left.remainder ||
      items[left.index].id.localeCompare(items[right.index].id),
  )
  for (let index = 0; remainder > 0; index += 1, remainder -= 1) {
    ranked[index % ranked.length].allocatedTotal += 1
  }

  return shares
    .sort((left, right) => left.index - right.index)
    .map((share) => share.allocatedTotal / share.quantity)
}
