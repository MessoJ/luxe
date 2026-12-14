"use client"

import type { PublicMarketingConfig } from "@lib/data/content-blocks"
import { readConsentPreferences } from "./consent"

export type MarketingEventName =
  | "ViewContent"
  | "AddToCart"
  | "InitiateCheckout"
  | "Purchase"

export type MarketingItemPayload = {
  product_id: string
  category?: string | null
  quantity?: number
  price_kes?: number
}

export type MarketingEventInput = {
  name: MarketingEventName
  event_id?: string
  value_kes: number
  currency?: string
  items: MarketingItemPayload[]
}

export type CapturedAttribution = {
  utm_source: string | null
  utm_medium: string | null
  utm_campaign: string | null
  utm_content: string | null
  utm_term: string | null
  fbclid: string | null
  ttclid: string | null
  gclid: string | null
}

const ATTRIBUTION_STORAGE_KEY = "luxe_marketing_attribution_v1"
const PURCHASE_EVENT_ID_KEY = "luxe_purchase_event_id_v1"
const CONFIG_GLOBAL_KEY = "__luxeMarketingConfig"

export function isExcludedTrackingPath(pathname: string): boolean {
  return /(^|\/)(account|saved|orders)(\/|$)/.test(pathname)
}

export function setGlobalMarketingConfig(config: PublicMarketingConfig | null) {
  if (typeof window === "undefined") return
  ;(window as unknown as Record<string, unknown>)[CONFIG_GLOBAL_KEY] = config
}

export function getGlobalMarketingConfig(): PublicMarketingConfig | null {
  if (typeof window === "undefined") return null
  return (
    ((window as unknown as Record<string, unknown>)[
      CONFIG_GLOBAL_KEY
    ] as PublicMarketingConfig | null) ?? null
  )
}

export function getOrCreatePurchaseEventId(): string {
  if (typeof window === "undefined") return ""
  try {
    const existing = window.sessionStorage.getItem(PURCHASE_EVENT_ID_KEY)
    if (existing) return existing
    const next =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? `luxe-evt-${crypto.randomUUID()}`
        : `luxe-evt-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
    window.sessionStorage.setItem(PURCHASE_EVENT_ID_KEY, next)
    return next
  } catch {
    return `luxe-evt-${Date.now()}`
  }
}

export function clearPurchaseEventId() {
  if (typeof window === "undefined") return
  try {
    window.sessionStorage.removeItem(PURCHASE_EVENT_ID_KEY)
  } catch {
    // Ignore storage error.
  }
}

export function captureAttributionFromLocation(): CapturedAttribution | null {
  if (typeof window === "undefined") return null
  const consent = readConsentPreferences()
  if (!consent || (!consent.analytics && !consent.advertising)) {
    return null
  }

  const params = new URLSearchParams(window.location.search)
  const fromUrl: CapturedAttribution = {
    utm_source: params.get("utm_source"),
    utm_medium: params.get("utm_medium"),
    utm_campaign: params.get("utm_campaign"),
    utm_content: params.get("utm_content"),
    utm_term: params.get("utm_term"),
    fbclid: consent.advertising ? params.get("fbclid") : null,
    ttclid: consent.advertising ? params.get("ttclid") : null,
    gclid: consent.advertising ? params.get("gclid") : null,
  }

  const hasNewParams = Object.values(fromUrl).some(Boolean)
  if (hasNewParams) {
    try {
      window.sessionStorage.setItem(
        ATTRIBUTION_STORAGE_KEY,
        JSON.stringify(fromUrl),
      )
    } catch {
      // Ignore storage errors.
    }
    return fromUrl
  }

  try {
    const stored = window.sessionStorage.getItem(ATTRIBUTION_STORAGE_KEY)
    return stored ? (JSON.parse(stored) as CapturedAttribution) : null
  } catch {
    return null
  }
}

export function clearStoredAttribution() {
  if (typeof window === "undefined") return
  try {
    window.sessionStorage.removeItem(ATTRIBUTION_STORAGE_KEY)
  } catch {
    // Ignore storage errors.
  }
}

export async function syncCartAttribution(cartId: string | undefined) {
  if (typeof window === "undefined" || !cartId) return
  const consent = readConsentPreferences()
  const backendUrl =
    process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL?.replace(/\/+$/, "") || ""
  const publishableKey = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || ""
  if (!backendUrl) return

  const attribution = captureAttributionFromLocation()
  const purchaseEventId = consent?.advertising
    ? getOrCreatePurchaseEventId()
    : undefined

  try {
    const response = await fetch(`${backendUrl}/store/marketing/attribution`, {
      method: "POST",
      credentials: "include",
      headers: {
        "content-type": "application/json",
        ...(publishableKey ? { "x-publishable-api-key": publishableKey } : {}),
      },
      body: JSON.stringify({
        cart_id: cartId,
        consent_analytics: Boolean(consent?.analytics),
        consent_advertising: Boolean(consent?.advertising),
        ...(purchaseEventId ? { purchase_event_id: purchaseEventId } : {}),
        ...(attribution ? { attribution } : {}),
      }),
    })
    await response.arrayBuffer().catch(() => undefined)
  } catch {
    // Non-blocking attribution sync.
  }
}

function ensureTagScript(id: string, src: string) {
  if (typeof document === "undefined") return
  if (document.getElementById(id)) return
  const script = document.createElement("script")
  script.id = id
  script.async = true
  script.src = src
  document.head.appendChild(script)
}

type FbqCallable = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void
  queue?: unknown[]
  push?: (...args: unknown[]) => void
  loaded?: boolean
  version?: string
}

export function initializeConsentedTags(config: PublicMarketingConfig | null) {
  if (typeof window === "undefined" || !config) return
  const consent = readConsentPreferences()
  if (!consent) return

  const win = window as Window & {
    fbq?: FbqCallable
    _fbq?: unknown
    ttq?: Record<string, unknown> & {
      load?: (id: string) => void
      track?: (name: string, payload?: unknown) => void
    }
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
  }

  if (consent.analytics && config.ga4_measurement_id) {
    ensureTagScript(
      "luxe-gtag-script",
      `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(config.ga4_measurement_id)}`,
    )
    win.dataLayer = win.dataLayer || []
    const gtag =
      win.gtag ||
      function (...args: unknown[]) {
        win.dataLayer?.push(args as unknown)
      }
    win.gtag = gtag
    gtag("js", new Date())
    gtag("config", config.ga4_measurement_id, { anonymize_ip: true })
    if (consent.advertising && config.google_ads_conversion_id) {
      gtag("config", config.google_ads_conversion_id)
    }
  }

  if (consent.advertising && config.meta_pixel_id) {
    if (!win.fbq) {
      const fbqFn: FbqCallable = (...args: unknown[]) => {
        if (fbqFn.callMethod) {
          fbqFn.callMethod(...args)
        } else {
          fbqFn.queue?.push(args)
        }
      }
      fbqFn.push = fbqFn
      fbqFn.loaded = true
      fbqFn.version = "2.0"
      fbqFn.queue = []
      win.fbq = fbqFn
      win._fbq = fbqFn
    }
    ensureTagScript(
      "luxe-meta-pixel-script",
      "https://connect.facebook.net/en_US/fbevents.js",
    )
    win.fbq("init", config.meta_pixel_id)
  }

  if (consent.advertising && config.tiktok_pixel_id) {
    win.ttq = win.ttq || {
      track: (...args: unknown[]) => {
        win.dataLayer?.push(args)
      },
    }
    ensureTagScript(
      "luxe-tiktok-pixel-script",
      `https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${encodeURIComponent(config.tiktok_pixel_id)}`,
    )
    win.ttq.load?.(config.tiktok_pixel_id)
  }
}

export function trackMarketingEvent(input: MarketingEventInput) {
  if (typeof window === "undefined") return
  if (isExcludedTrackingPath(window.location.pathname)) {
    return
  }

  const consent = readConsentPreferences()
  if (!consent?.advertising) {
    return
  }

  const config = getGlobalMarketingConfig()
  if (!config) {
    return
  }

  initializeConsentedTags(config)

  const eventId =
    input.event_id ||
    (input.name === "Purchase"
      ? getOrCreatePurchaseEventId()
      : `luxe-${input.name.toLowerCase()}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`)

  const contentIds = input.items
    .map((item) => item.product_id)
    .filter(Boolean)
  const categories = Array.from(
    new Set(
      input.items
        .map((item) => item.category?.trim())
        .filter((cat): cat is string => Boolean(cat)),
    ),
  )
  const currency = (input.currency || "KES").toUpperCase()
  const value = Number(input.value_kes.toFixed(2))
  const numItems = input.items.reduce(
    (sum, item) => sum + Math.max(1, item.quantity ?? 1),
    0,
  )

  const sanitizedMetaPayload = {
    currency,
    value,
    content_type: "product",
    content_ids: contentIds,
    ...(categories.length ? { content_category: categories.join(", ") } : {}),
    num_items: numItems,
  }

  const sanitizedTiktokPayload = {
    currency,
    value,
    content_type: "product",
    contents: input.items.map((item) => ({
      content_id: item.product_id,
      ...(item.category ? { content_category: item.category } : {}),
      quantity: Math.max(1, item.quantity ?? 1),
    })),
  }

  const ga4EventMap: Record<MarketingEventName, string> = {
    ViewContent: "view_item",
    AddToCart: "add_to_cart",
    InitiateCheckout: "begin_checkout",
    Purchase: "purchase",
  }

  const win = window as Window & {
    fbq?: (...args: unknown[]) => void
    ttq?: { track?: (...args: unknown[]) => void }
    gtag?: (...args: unknown[]) => void
    __luxeTrackedEvents?: unknown[]
  }

  win.__luxeTrackedEvents = win.__luxeTrackedEvents || []
  win.__luxeTrackedEvents.push({
    name: input.name,
    event_id: eventId,
    currency,
    value,
    content_ids: contentIds,
    categories,
  })

  if (config.meta_pixel_id && win.fbq) {
    win.fbq("track", input.name, sanitizedMetaPayload, { eventID: eventId })
  }

  if (config.tiktok_pixel_id && win.ttq?.track) {
    win.ttq.track(input.name, { ...sanitizedTiktokPayload, event_id: eventId })
  }

  if (config.ga4_measurement_id && win.gtag) {
    win.gtag("event", ga4EventMap[input.name], {
      transaction_id: input.name === "Purchase" ? eventId : undefined,
      currency,
      value,
      items: input.items.map((item) => ({
        item_id: item.product_id,
        ...(item.category ? { item_category: item.category } : {}),
        quantity: Math.max(1, item.quantity ?? 1),
      })),
    })
  }

  if (
    input.name === "Purchase" &&
    config.google_ads_conversion_id &&
    config.google_ads_conversion_label &&
    win.gtag
  ) {
    win.gtag("event", "conversion", {
      send_to: `${config.google_ads_conversion_id}/${config.google_ads_conversion_label}`,
      value,
      currency,
      transaction_id: eventId,
    })
  }
}
