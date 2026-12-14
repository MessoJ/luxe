export type SchedulableRecord = {
  status: string
  starts_at?: string | Date | null
  ends_at?: string | Date | null
  position?: number
  created_at?: string | Date | null
}

/**
 * Returns true only when a published block or active sale is inside its optional
 * [starts_at, ends_at] window at the given timestamp.
 */
export function isWithinActiveWindow(
  record: SchedulableRecord,
  activeStatus: string,
  now: Date = new Date(),
): boolean {
  if (record.status !== activeStatus) {
    return false
  }
  const nowMs = now.getTime()
  if (record.starts_at) {
    const startMs = new Date(record.starts_at).getTime()
    if (Number.isNaN(startMs) || nowMs < startMs) {
      return false
    }
  }
  if (record.ends_at) {
    const endMs = new Date(record.ends_at).getTime()
    if (Number.isNaN(endMs) || nowMs > endMs) {
      return false
    }
  }
  return true
}

export function sortContentBlocks<T extends { position?: number; created_at?: string | Date | null }>(
  blocks: T[],
): T[] {
  return [...blocks].sort((left, right) => {
    const posDiff = (left.position ?? 0) - (right.position ?? 0)
    if (posDiff !== 0) {
      return posDiff
    }
    const leftCreated = left.created_at ? new Date(left.created_at).getTime() : 0
    const rightCreated = right.created_at ? new Date(right.created_at).getTime() : 0
    return leftCreated - rightCreated
  })
}
