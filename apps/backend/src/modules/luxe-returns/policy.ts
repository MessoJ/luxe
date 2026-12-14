export const RETURN_WINDOW_MS = 14 * 24 * 60 * 60 * 1000
export const ITEM_CONDITION_ATTESTATION_NOTE =
  "Customer confirms the item is unused and its labels are attached."
export const HYGIENE_SEAL_ATTESTATION_NOTE =
  "Customer confirms the hygiene seal is intact."

export function getReturnableQuantity(
  fulfilled: number,
  requested: number,
  received: number,
  dismissed: number,
): number {
  return Math.max(0, fulfilled - requested - received - dismissed)
}

export function isWithinReturnWindow(
  deliveredAt: string | null,
  now: number,
): boolean {
  if (!deliveredAt) {
    return false
  }

  const deliveredAtMs = Date.parse(deliveredAt)
  const elapsed = now - deliveredAtMs
  return Number.isFinite(deliveredAtMs) && elapsed >= 0 && elapsed <= RETURN_WINDOW_MS
}

export function isHygieneSealed(metadata: unknown): boolean {
  return (
    typeof metadata === "object" &&
    metadata !== null &&
    "hygiene_sealed" in metadata &&
    metadata.hygiene_sealed === true
  )
}
