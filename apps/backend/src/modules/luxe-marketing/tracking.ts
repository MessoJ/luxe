import { createHash } from "node:crypto"
import type { TrackingEventName } from "./constants"

export type SanitizedTrackingItem = {
  product_id: string
  category?: string | null
  quantity: number
  unit_price_kes?: number
}

export type SanitizedPurchaseInput = {
  order_id: string
  event_id: string
  event_time_sec: number
  currency: string
  value_kes: number
  items: SanitizedTrackingItem[]
  attribution?: {
    utm_source?: string | null
    utm_medium?: string | null
    utm_campaign?: string | null
    fbclid?: string | null
    ttclid?: string | null
    gclid?: string | null
  }
  event_source_url?: string
  external_id_hash?: string
}

export type MarketingRuntimeConfig = {
  meta_pixel_id: string | null
  meta_capi_token: string | null
  tiktok_pixel_id: string | null
  tiktok_events_token: string | null
  ga4_measurement_id: string | null
  google_ads_conversion_id: string | null
  google_ads_conversion_label: string | null
  intimate_apparel_policy_confirmed: boolean
}

export function hashIdentifier(raw: string): string {
  return createHash("sha256").update(raw.trim().toLowerCase()).digest("hex")
}

export function buildSanitizedServerPurchasePayloads(
  input: SanitizedPurchaseInput,
) {
  const contentIds = input.items
    .map((item) => item.product_id)
    .filter((id) => typeof id === "string" && id.length > 0)
  const categories = Array.from(
    new Set(
      input.items
        .map((item) => item.category?.trim())
        .filter((cat): cat is string => Boolean(cat)),
    ),
  )
  const numItems = input.items.reduce(
    (sum, item) => sum + Math.max(1, item.quantity || 1),
    0,
  )

  const userData: Record<string, unknown> = {}
  if (input.external_id_hash) {
    userData.external_id = [input.external_id_hash]
  }
  if (input.attribution?.fbclid) {
    userData.fbc = `fb.1.${input.event_time_sec}.${input.attribution.fbclid}`
  }

  const metaPayload = {
    data: [
      {
        event_name: "Purchase" satisfies TrackingEventName,
        event_time: input.event_time_sec,
        event_id: input.event_id,
        action_source: "website",
        ...(input.event_source_url
          ? { event_source_url: input.event_source_url }
          : {}),
        ...(Object.keys(userData).length ? { user_data: userData } : {}),
        custom_data: {
          currency: input.currency.toUpperCase(),
          value: Number(input.value_kes.toFixed(2)),
          content_type: "product",
          content_ids: contentIds,
          ...(categories.length
            ? { content_category: categories.join(", ") }
            : {}),
          num_items: numItems,
          order_id: input.order_id,
        },
      },
    ],
  }

  const tiktokPayload = {
    event_source: "web",
    event_source_id: "",
    data: [
      {
        event: "Purchase" satisfies TrackingEventName,
        event_time: input.event_time_sec,
        event_id: input.event_id,
        ...(input.attribution?.ttclid || input.external_id_hash
          ? {
              user: {
                ...(input.attribution?.ttclid
                  ? { ttclid: input.attribution.ttclid }
                  : {}),
                ...(input.external_id_hash
                  ? { external_id: input.external_id_hash }
                  : {}),
              },
            }
          : {}),
        properties: {
          currency: input.currency.toUpperCase(),
          value: Number(input.value_kes.toFixed(2)),
          content_type: "product",
          contents: input.items.map((item) => ({
            content_id: item.product_id,
            ...(item.category ? { content_category: item.category } : {}),
            quantity: Math.max(1, item.quantity || 1),
          })),
        },
      },
    ],
  }

  return {
    metaPayload,
    tiktokPayload,
    summary: {
      event_id: input.event_id,
      order_id: input.order_id,
      currency: input.currency.toUpperCase(),
      value: Number(input.value_kes.toFixed(2)),
      content_ids: contentIds,
      categories,
      num_items: numItems,
    },
  }
}

export type ParsedAdSpendRow = {
  campaign_date: string
  source: string
  campaign: string
  spend_kes: number
  notes: string | null
}

export function parseAdSpendCsv(csvText: string): ParsedAdSpendRow[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)

  if (!lines.length) {
    return []
  }

  const parseCsvLine = (line: string): string[] => {
    const cells: string[] = []
    let current = ""
    let inQuotes = false
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"'
          i++
        } else {
          inQuotes = !inQuotes
        }
      } else if (ch === "," && !inQuotes) {
        cells.push(current.trim())
        current = ""
      } else {
        current += ch
      }
    }
    cells.push(current.trim())
    return cells
  }

  const rows: ParsedAdSpendRow[] = []
  const headerCells = parseCsvLine(lines[0]).map((c) => c.toLowerCase())
  const hasHeader =
    headerCells.includes("source") &&
    (headerCells.includes("spend_kes") || headerCells.includes("spend"))

  const startIndex = hasHeader ? 1 : 0
  const dateIdx = hasHeader
    ? headerCells.findIndex((c) => c === "campaign_date" || c === "date")
    : 0
  const sourceIdx = hasHeader ? headerCells.indexOf("source") : 1
  const campaignIdx = hasHeader ? headerCells.indexOf("campaign") : 2
  const spendIdx = hasHeader
    ? headerCells.findIndex((c) => c === "spend_kes" || c === "spend")
    : 3
  const notesIdx = hasHeader ? headerCells.indexOf("notes") : 4

  for (let i = startIndex; i < lines.length; i++) {
    const cells = parseCsvLine(lines[i])
    const campaignDate =
      (dateIdx >= 0 ? cells[dateIdx] : "")?.trim() ||
      new Date().toISOString().slice(0, 10)
    const source = (sourceIdx >= 0 ? cells[sourceIdx] : "")?.trim()
    const campaign =
      (campaignIdx >= 0 ? cells[campaignIdx] : "")?.trim() || "(direct)"
    const rawSpend = (spendIdx >= 0 ? cells[spendIdx] : "")?.trim()
    const spendKes = Number(rawSpend)
    const notes =
      notesIdx >= 0 && cells[notesIdx]?.trim() ? cells[notesIdx].trim() : null

    if (!source || !Number.isFinite(spendKes) || spendKes < 0) {
      throw new Error(
        `Invalid CSV row at line ${i + 1}: expected valid source and non-negative spend_kes.`,
      )
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(campaignDate)) {
      throw new Error(
        `Invalid campaign_date at line ${i + 1}: expected YYYY-MM-DD.`,
      )
    }

    rows.push({
      campaign_date: campaignDate,
      source: source.toLowerCase(),
      campaign,
      spend_kes: Number(spendKes.toFixed(2)),
      notes,
    })
  }

  return rows
}

export function resolveEffectiveMarketingConfig(
  stored: Partial<MarketingRuntimeConfig> | null | undefined,
): MarketingRuntimeConfig {
  return {
    meta_pixel_id:
      stored?.meta_pixel_id ?? process.env.META_PIXEL_ID ?? null,
    meta_capi_token:
      stored?.meta_capi_token ?? process.env.META_CAPI_TOKEN ?? null,
    tiktok_pixel_id:
      stored?.tiktok_pixel_id ?? process.env.TIKTOK_PIXEL_ID ?? null,
    tiktok_events_token:
      stored?.tiktok_events_token ?? process.env.TIKTOK_EVENTS_TOKEN ?? null,
    ga4_measurement_id:
      stored?.ga4_measurement_id ?? process.env.GA4_MEASUREMENT_ID ?? null,
    google_ads_conversion_id:
      stored?.google_ads_conversion_id ??
      process.env.GOOGLE_ADS_CONVERSION_ID ??
      null,
    google_ads_conversion_label:
      stored?.google_ads_conversion_label ??
      process.env.GOOGLE_ADS_CONVERSION_LABEL ??
      null,
    intimate_apparel_policy_confirmed: Boolean(
      stored?.intimate_apparel_policy_confirmed,
    ),
  }
}
