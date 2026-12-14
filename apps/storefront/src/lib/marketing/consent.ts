"use client"

export type ConsentPreferences = {
  consent_id: string
  essential: true
  analytics: boolean
  advertising: boolean
  policy_version: string
  recorded_at: string
}

export const CONSENT_COOKIE_NAME = "_luxe_consent"
export const CONSENT_STORAGE_KEY = "luxe_consent_preferences_v1"
export const OPEN_CONSENT_EVENT = "luxe:open-cookie-preferences"
export const CONSENT_UPDATED_EVENT = "luxe:consent-updated"
export const DEFAULT_POLICY_VERSION = "ke-dpa-2026-v1-pending-legal-review"

function getOrCreateConsentId(): string {
  if (typeof window === "undefined") {
    return ""
  }
  const existing = readConsentPreferences()?.consent_id
  if (existing) {
    return existing
  }
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }
  return `consent-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

export function readConsentPreferences(): ConsentPreferences | null {
  if (typeof window === "undefined") {
    return null
  }

  try {
    const match = document.cookie
      .split("; ")
      .find((entry) => entry.startsWith(`${CONSENT_COOKIE_NAME}=`))
    if (match) {
      const raw = decodeURIComponent(match.slice(CONSENT_COOKIE_NAME.length + 1))
      const parsed = JSON.parse(raw) as Partial<ConsentPreferences>
      if (
        typeof parsed.consent_id === "string" &&
        typeof parsed.analytics === "boolean" &&
        typeof parsed.advertising === "boolean"
      ) {
        return {
          consent_id: parsed.consent_id,
          essential: true,
          analytics: parsed.analytics,
          advertising: parsed.advertising,
          policy_version: parsed.policy_version || DEFAULT_POLICY_VERSION,
          recorded_at: parsed.recorded_at || new Date().toISOString(),
        }
      }
    }
  } catch {
    // Fallback to localStorage below.
  }

  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<ConsentPreferences>
    if (
      typeof parsed.consent_id === "string" &&
      typeof parsed.analytics === "boolean" &&
      typeof parsed.advertising === "boolean"
    ) {
      return {
        consent_id: parsed.consent_id,
        essential: true,
        analytics: parsed.analytics,
        advertising: parsed.advertising,
        policy_version: parsed.policy_version || DEFAULT_POLICY_VERSION,
        recorded_at: parsed.recorded_at || new Date().toISOString(),
      }
    }
  } catch {
    return null
  }

  return null
}

export function applyGoogleConsentMode(preferences: {
  analytics: boolean
  advertising: boolean
}) {
  if (typeof window === "undefined") return
  const win = window as Window & {
    dataLayer?: unknown[][]
    gtag?: (...args: unknown[]) => void
  }
  win.dataLayer = win.dataLayer || []
  const gtagFn =
    win.gtag ||
    function (...args: unknown[]) {
      win.dataLayer?.push(args)
    }
  win.gtag = gtagFn
  gtagFn("consent", "update", {
    analytics_storage: preferences.analytics ? "granted" : "denied",
    ad_storage: preferences.advertising ? "granted" : "denied",
    ad_user_data: preferences.advertising ? "granted" : "denied",
    ad_personalization: preferences.advertising ? "granted" : "denied",
  })
}

export function clearNonEssentialMarketingCookies() {
  if (typeof document === "undefined") return
  const marketingPrefixes = ["_fbp", "_fbc", "_ttp", "_ga", "_gcl_au", "_gid"]
  const cookieNames = document.cookie
    .split("; ")
    .map((part) => part.split("=")[0]?.trim())
    .filter(Boolean)

  for (const name of cookieNames) {
    if (
      marketingPrefixes.some(
        (prefix) => name === prefix || name.startsWith(`${prefix}_`),
      )
    ) {
      document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax`
    }
  }
}

export async function saveConsentPreferences(input: {
  analytics: boolean
  advertising: boolean
  source?: "banner" | "preferences" | "checkout"
}): Promise<ConsentPreferences> {
  const consentId = getOrCreateConsentId()
  const nowIso = new Date().toISOString()
  let saved: ConsentPreferences = {
    consent_id: consentId,
    essential: true,
    analytics: input.analytics,
    advertising: input.advertising,
    policy_version: DEFAULT_POLICY_VERSION,
    recorded_at: nowIso,
  }

  const backendUrl =
    process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL?.replace(/\/+$/, "") || ""
  const publishableKey = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || ""

  if (backendUrl) {
    try {
      const response = await fetch(`${backendUrl}/store/consent`, {
        method: "POST",
        credentials: "include",
        headers: {
          "content-type": "application/json",
          ...(publishableKey ? { "x-publishable-api-key": publishableKey } : {}),
        },
        body: JSON.stringify({
          consent_id: consentId,
          analytics: input.analytics,
          advertising: input.advertising,
          policy_version: DEFAULT_POLICY_VERSION,
          source: input.source ?? "banner",
        }),
      })
      if (response.ok) {
        const data = (await response.json()) as {
          consent?: Partial<ConsentPreferences>
        }
        if (data.consent) {
          saved = {
            consent_id: data.consent.consent_id || consentId,
            essential: true,
            analytics: Boolean(data.consent.analytics),
            advertising: Boolean(data.consent.advertising),
            policy_version:
              data.consent.policy_version || DEFAULT_POLICY_VERSION,
            recorded_at: data.consent.recorded_at || nowIso,
          }
        }
      } else {
        await response.body?.cancel().catch(() => undefined)
      }
    } catch {
      // Persist locally if backend request is briefly unavailable.
    }
  }

  try {
    document.cookie = `${CONSENT_COOKIE_NAME}=${encodeURIComponent(
      JSON.stringify(saved),
    )}; Path=/; Max-Age=15552000; SameSite=Lax`
    window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(saved))
  } catch {
    // Ignore storage quota issues.
  }

  applyGoogleConsentMode({
    analytics: saved.analytics,
    advertising: saved.advertising,
  })

  if (!saved.analytics && !saved.advertising) {
    clearNonEssentialMarketingCookies()
  }

  window.dispatchEvent(
    new CustomEvent<ConsentPreferences>(CONSENT_UPDATED_EVENT, { detail: saved }),
  )
  return saved
}

export function openCookiePreferences() {
  if (typeof window === "undefined") return
  window.dispatchEvent(new Event(OPEN_CONSENT_EVENT))
}
