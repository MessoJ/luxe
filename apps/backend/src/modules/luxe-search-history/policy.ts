export const SEARCH_HISTORY_LIMIT = 10
export const SEARCH_HISTORY_RETENTION_MS = 90 * 24 * 60 * 60 * 1000
export const SEARCH_ANALYTICS_RETENTION_MONTHS = 12

export type SearchHistoryRecord = {
  id: string
  query: string
  normalized_query: string
  created_at: Date
}

export function normalizeSearchQuery(query: string): string {
  return query.trim().toLocaleLowerCase("en-KE")
}

export function getSearchAnalyticsCutoff(now: number): Date {
  const cutoff = new Date(now)
  const day = cutoff.getUTCDate()
  cutoff.setUTCDate(1)
  cutoff.setUTCMonth(cutoff.getUTCMonth() - SEARCH_ANALYTICS_RETENTION_MONTHS)
  const lastDay = new Date(
    Date.UTC(cutoff.getUTCFullYear(), cutoff.getUTCMonth() + 1, 0),
  ).getUTCDate()
  cutoff.setUTCDate(Math.min(day, lastDay))
  return cutoff
}

export function partitionSearchHistory(
  entries: SearchHistoryRecord[],
  now: number,
): {
  expired: SearchHistoryRecord[]
  active: SearchHistoryRecord[]
  retained: SearchHistoryRecord[]
  overflow: SearchHistoryRecord[]
} {
  const cutoff = now - SEARCH_HISTORY_RETENTION_MS
  const active = entries.filter(
    (entry) => entry.created_at.getTime() >= cutoff,
  )
  const expired = entries.filter(
    (entry) => entry.created_at.getTime() < cutoff,
  )
  const sorted = active.sort(
    (left, right) => right.created_at.getTime() - left.created_at.getTime(),
  )

  return {
    expired,
    active: sorted,
    retained: sorted.slice(0, SEARCH_HISTORY_LIMIT),
    overflow: sorted.slice(SEARCH_HISTORY_LIMIT),
  }
}
