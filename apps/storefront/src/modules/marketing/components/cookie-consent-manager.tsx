"use client"

import {
  getPublicMarketingConfig,
  type PublicMarketingConfig,
} from "@lib/data/content-blocks"
import {
  CONSENT_UPDATED_EVENT,
  OPEN_CONSENT_EVENT,
  readConsentPreferences,
  saveConsentPreferences,
  type ConsentPreferences,
} from "@lib/marketing/consent"
import {
  clearStoredAttribution,
  initializeConsentedTags,
  setGlobalMarketingConfig,
  syncCartAttribution,
} from "@lib/marketing/tracker"
import { ShieldCheck, SlidersHorizontal, X } from "lucide-react"
import {
  useEffect,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
} from "react"

const subscribeHydration = () => () => {}
const getClientHydrated = () => true
const getServerHydrated = () => false

export default function CookieConsentManager({
  marketingConfig,
  cartId,
}: {
  marketingConfig: PublicMarketingConfig | null
  cartId?: string
}) {
  const mounted = useSyncExternalStore(
    subscribeHydration,
    getClientHydrated,
    getServerHydrated,
  )
  const [preferences, setPreferences] = useState<ConsentPreferences | null>(() =>
    readConsentPreferences(),
  )
  const [dismissedBanner, setDismissedBanner] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [analytics, setAnalytics] = useState(
    () => Boolean(readConsentPreferences()?.analytics),
  )
  const [advertising, setAdvertising] = useState(
    () => Boolean(readConsentPreferences()?.advertising),
  )
  const [saving, setSaving] = useState(false)

  const showBanner = mounted && !preferences && !dismissedBanner

  useLayoutEffect(() => {
    setGlobalMarketingConfig(marketingConfig)
  }, [marketingConfig])

  useEffect(() => {
    let activeConfig = marketingConfig
    setGlobalMarketingConfig(activeConfig)

    const resolveLatestConfig = async (): Promise<PublicMarketingConfig | null> => {
      const hasAnyTag = Boolean(
        activeConfig?.meta_pixel_id ||
          activeConfig?.tiktok_pixel_id ||
          activeConfig?.ga4_measurement_id,
      )
      if (hasAnyTag) {
        return activeConfig
      }
      const fresh = await getPublicMarketingConfig()
      if (!fresh) return activeConfig
      activeConfig = fresh
      setGlobalMarketingConfig(fresh)
      return fresh
    }

    const current = readConsentPreferences()

    if (current) {
      if (current.analytics || current.advertising) {
        void resolveLatestConfig().then((cfg) => initializeConsentedTags(cfg))
      }
      if (cartId) {
        void syncCartAttribution(cartId)
      }
    }

    const handleOpen = () => {
      const latest = readConsentPreferences()
      setAnalytics(Boolean(latest?.analytics))
      setAdvertising(Boolean(latest?.advertising))
      setShowModal(true)
    }

    const handleUpdated = (event: Event) => {
      const detail = (event as CustomEvent<ConsentPreferences>).detail
      if (detail) {
        setPreferences(detail)
        setAnalytics(detail.analytics)
        setAdvertising(detail.advertising)
        if (detail.analytics || detail.advertising) {
          void resolveLatestConfig().then((cfg) => initializeConsentedTags(cfg))
        } else {
          clearStoredAttribution()
        }
        if (cartId) {
          void syncCartAttribution(cartId)
        }
      }
    }

    window.addEventListener(OPEN_CONSENT_EVENT, handleOpen)
    window.addEventListener(CONSENT_UPDATED_EVENT, handleUpdated)
    return () => {
      window.removeEventListener(OPEN_CONSENT_EVENT, handleOpen)
      window.removeEventListener(CONSENT_UPDATED_EVENT, handleUpdated)
    }
  }, [cartId, marketingConfig])

  const commitChoice = async (
    nextAnalytics: boolean,
    nextAdvertising: boolean,
    source: "banner" | "preferences",
  ) => {
    setSaving(true)
    try {
      const saved = await saveConsentPreferences({
        analytics: nextAnalytics,
        advertising: nextAdvertising,
        source,
      })
      setPreferences(saved)
      setDismissedBanner(true)
      setShowModal(false)
    } finally {
      setSaving(false)
    }
  }

  if (!mounted) {
    return null
  }

  return (
    <>
      {showBanner && !showModal ? (
        <section
          role="region"
          aria-label="Cookie preferences notice"
          data-testid="cookie-consent-banner"
          className="fixed inset-x-3 bottom-[calc(var(--dock-height)+var(--safe-bottom)+14px)] z-50 mx-auto max-w-[680px] rounded-card border border-[#E5C29F]/25 bg-[#140E0C]/95 p-4 text-[#F7EFE6] shadow-2xl backdrop-blur-xl md:bottom-5 md:p-5"
        >
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-pill border border-[#E5C29F]/30 bg-[#E5C29F]/10 text-[#E5C29F]">
              <ShieldCheck size={18} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold leading-[20px] text-[#F7EFE6]">
                Your privacy stays in your hands
              </p>
              <p className="mt-1 text-[12px] leading-[18px] text-[#CFC3B8]">
                Essential cookies keep your bag and checkout working. Optional
                analytics and advertising cookies stay off unless you choose to
                enable them.
              </p>
              <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                <button
                  type="button"
                  disabled={saving}
                  data-testid="consent-reject-all"
                  onClick={() => void commitChoice(false, false, "banner")}
                  className="inline-flex min-h-11 items-center justify-center rounded-pill border border-white/25 bg-white/10 px-4 text-[13px] font-medium text-[#F7EFE6] transition-colors hover:bg-white/20 disabled:opacity-60"
                >
                  Reject all
                </button>
                <button
                  type="button"
                  disabled={saving}
                  data-testid="consent-accept-all"
                  onClick={() => void commitChoice(true, true, "banner")}
                  className="inline-flex min-h-11 items-center justify-center rounded-pill border border-[#E5C29F] bg-[#E5C29F] px-4 text-[13px] font-medium text-[#1A120E] transition-colors hover:bg-[#F0D3B5] disabled:opacity-60"
                >
                  Accept all
                </button>
                <button
                  type="button"
                  disabled={saving}
                  data-testid="consent-manage-choices"
                  onClick={() => setShowModal(true)}
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-pill border border-white/15 bg-transparent px-4 text-[13px] font-medium text-[#D9B89A] transition-colors hover:border-[#E5C29F]/50 hover:text-[#F7EFE6]"
                >
                  <SlidersHorizontal size={14} aria-hidden="true" />
                  <span>Manage choices</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {showModal ? (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/65 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cookie-preferences-heading"
          data-testid="cookie-consent-modal"
        >
          <div className="w-full max-w-[500px] rounded-t-card border border-white/15 bg-[#17110E] p-5 text-[#F7EFE6] shadow-2xl sm:rounded-card sm:p-6">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h2
                  id="cookie-preferences-heading"
                  className="font-serif text-[22px] font-normal leading-[28px] text-[#F7EFE6]"
                >
                  Cookie preferences
                </h2>
                <p className="mt-1 text-[12px] leading-[17px] text-[#B6A79A]">
                  Choose which optional cookies Luxe &amp; Lace can use.
                  Changes apply immediately.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close cookie preferences"
                onClick={() => setShowModal(false)}
                className="flex size-10 shrink-0 items-center justify-center rounded-pill border border-white/15 text-[#F7EFE6] hover:bg-white/10"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="my-5 space-y-3">
              <div className="flex items-start justify-between gap-3 rounded-tile border border-white/10 bg-white/5 p-3.5">
                <div>
                  <p className="text-[14px] font-medium text-[#F7EFE6]">
                    Essential cookies
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#B6A79A]">
                    Required for your shopping bag, checkout, security, and
                    saving your privacy choice.
                  </p>
                </div>
                <span className="shrink-0 rounded-pill border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-[#E5C29F]">
                  Always on
                </span>
              </div>

              <label className="flex cursor-pointer items-start justify-between gap-3 rounded-tile border border-white/10 bg-white/5 p-3.5">
                <div>
                  <p className="text-[14px] font-medium text-[#F7EFE6]">
                    Analytics
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#B6A79A]">
                    Helps us understand storefront performance without storing
                    intimate product browsing on your profile.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={analytics}
                  onChange={(event) => setAnalytics(event.target.checked)}
                  aria-label="Analytics cookies"
                  className="mt-1 size-5 accent-[#E5C29F]"
                />
              </label>

              <label className="flex cursor-pointer items-start justify-between gap-3 rounded-tile border border-white/10 bg-white/5 p-3.5">
                <div>
                  <p className="text-[14px] font-medium text-[#F7EFE6]">
                    Advertising &amp; campaign attribution
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#B6A79A]">
                    Allows ad platforms to measure orders cleanly using product
                    IDs only, never intimate item names or personal contact
                    details.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={advertising}
                  onChange={(event) => setAdvertising(event.target.checked)}
                  aria-label="Advertising cookies"
                  className="mt-1 size-5 accent-[#E5C29F]"
                />
              </label>
            </div>

            {preferences ? (
              <p className="mb-4 text-[11px] text-[#8E7F73]">
                Policy version: {preferences.policy_version}
              </p>
            ) : null}

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                disabled={saving}
                onClick={() => void commitChoice(false, false, "preferences")}
                className="inline-flex min-h-11 items-center justify-center rounded-pill border border-white/25 bg-white/10 px-4 text-[13px] font-medium text-[#F7EFE6] hover:bg-white/20"
              >
                Reject all
              </button>
              <button
                type="button"
                disabled={saving}
                data-testid="consent-save-choices"
                onClick={() =>
                  void commitChoice(analytics, advertising, "preferences")
                }
                className="inline-flex min-h-11 items-center justify-center rounded-pill border border-[#E5C29F]/60 bg-[#2A1E19] px-4 text-[13px] font-medium text-[#F7EFE6] hover:bg-[#3A2922]"
              >
                Save choices
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void commitChoice(true, true, "preferences")}
                className="inline-flex min-h-11 items-center justify-center rounded-pill bg-[#E5C29F] px-4 text-[13px] font-medium text-[#1A120E] hover:bg-[#F0D3B5]"
              >
                Accept all
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
