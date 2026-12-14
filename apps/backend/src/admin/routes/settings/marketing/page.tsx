import { defineRouteConfig } from "@medusajs/admin-sdk"
import {
  Badge,
  Button,
  Checkbox,
  Container,
  Heading,
  Input,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import {
  LuxePageHeader,
  LuxeSectionTabs,
  SETTINGS_WORKSPACE_TABS,
} from "../../../components/luxe-admin-ui"
import { sdk } from "../../../lib/sdk"

type MarketingSettingsResponse = {
  settings: {
    meta_pixel_id: string | null
    meta_capi_configured: boolean
    tiktok_pixel_id: string | null
    tiktok_events_configured: boolean
    ga4_measurement_id: string | null
    google_ads_conversion_id: string | null
    google_ads_conversion_label: string | null
    intimate_apparel_policy_confirmed: boolean
  }
}

const MarketingSettingsPage = () => {
  const queryClient = useQueryClient()
  const [metaPixelId, setMetaPixelId] = useState("")
  const [metaCapiToken, setMetaCapiToken] = useState("")
  const [clearMetaToken, setClearMetaToken] = useState(false)
  const [tiktokPixelId, setTiktokPixelId] = useState("")
  const [tiktokEventsToken, setTiktokEventsToken] = useState("")
  const [clearTiktokToken, setClearTiktokToken] = useState(false)
  const [ga4Id, setGa4Id] = useState("")
  const [googleAdsId, setGoogleAdsId] = useState("")
  const [googleAdsLabel, setGoogleAdsLabel] = useState("")
  const [policyConfirmed, setPolicyConfirmed] = useState(false)
  const [savedNotice, setSavedNotice] = useState("")

  const settingsQuery = useQuery({
    queryKey: ["luxe-admin-marketing-settings"],
    queryFn: () =>
      sdk.client.fetch<MarketingSettingsResponse>("/admin/marketing/settings"),
  })

  useEffect(() => {
    if (!settingsQuery.data?.settings) return
    const s = settingsQuery.data.settings
    setMetaPixelId(s.meta_pixel_id ?? "")
    setTiktokPixelId(s.tiktok_pixel_id ?? "")
    setGa4Id(s.ga4_measurement_id ?? "")
    setGoogleAdsId(s.google_ads_conversion_id ?? "")
    setGoogleAdsLabel(s.google_ads_conversion_label ?? "")
    setPolicyConfirmed(s.intimate_apparel_policy_confirmed)
  }, [settingsQuery.data])

  const saveMutation = useMutation({
    mutationFn: () =>
      sdk.client.fetch<MarketingSettingsResponse>("/admin/marketing/settings", {
        method: "POST",
        body: {
          meta_pixel_id: metaPixelId.trim() || null,
          ...(metaCapiToken.trim()
            ? { meta_capi_token: metaCapiToken.trim() }
            : {}),
          clear_meta_capi_token: clearMetaToken,
          tiktok_pixel_id: tiktokPixelId.trim() || null,
          ...(tiktokEventsToken.trim()
            ? { tiktok_events_token: tiktokEventsToken.trim() }
            : {}),
          clear_tiktok_events_token: clearTiktokToken,
          ga4_measurement_id: ga4Id.trim() || null,
          google_ads_conversion_id: googleAdsId.trim() || null,
          google_ads_conversion_label: googleAdsLabel.trim() || null,
          intimate_apparel_policy_confirmed: policyConfirmed,
        },
      }),
    onMutate: () => setSavedNotice(""),
    onSuccess: async () => {
      setMetaCapiToken("")
      setTiktokEventsToken("")
      setClearMetaToken(false)
      setClearTiktokToken(false)
      setSavedNotice("Marketing settings saved.")
      await queryClient.invalidateQueries({
        queryKey: ["luxe-admin-marketing-settings"],
      })
    },
  })

  const current = settingsQuery.data?.settings

  return (
    <Container className="divide-y p-0 pb-24 sm:pb-6">
      <LuxePageHeader
        title="Marketing & pixels"
        description="Owner-only setup for Meta, TikTok, and Google tags. Leave fields empty until you have live credentials — no scripts load without IDs and shopper consent."
        badges={
          current ? (
            <Badge
              color={
                current.intimate_apparel_policy_confirmed ? "green" : "orange"
              }
            >
              {current.intimate_apparel_policy_confirmed
                ? "Ad-policy confirmed"
                : "Pending ad-policy confirmation"}
            </Badge>
          ) : null
        }
      />
      <LuxeSectionTabs label="Settings workspace" items={SETTINGS_WORKSPACE_TABS} />

      {settingsQuery.isLoading && (
        <p className="p-6 text-sm text-ui-fg-subtle">
          Loading marketing settings…
        </p>
      )}
      {settingsQuery.isError && (
        <p className="p-6 text-sm text-ui-fg-error" role="alert">
          Could not load marketing settings: {settingsQuery.error.message}
        </p>
      )}

      {current && (
        <div className="space-y-6 p-6">
          <div className="rounded-lg border border-ui-border-base bg-ui-bg-subtle p-4">
            <label className="flex items-start gap-3 text-sm">
              <Checkbox
                checked={policyConfirmed}
                onCheckedChange={(checked) =>
                  setPolicyConfirmed(Boolean(checked))
                }
              />
              <span>
                <span className="font-medium text-ui-fg-base">
                  Confirm intimate-apparel ad-policy eligibility
                </span>
                <span className="mt-0.5 block text-xs text-ui-fg-subtle">
                  Tick once Meta, TikTok, and Google account compliance checks
                  are approved for Luxe &amp; Lace campaigns. Tracking payloads
                  automatically send product IDs and categories only (never
                  lingerie item names or personal details).
                </span>
              </span>
            </label>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Container className="space-y-4 p-5">
              <div className="flex items-center justify-between gap-2">
                <Heading level="h2" className="text-base">
                  Meta (IG &amp; Facebook)
                </Heading>
                <Badge color={current.meta_pixel_id ? "green" : "grey"}>
                  {current.meta_pixel_id ? "Pixel set" : "Waiting for ID"}
                </Badge>
              </div>
              <label className="block space-y-1 text-xs font-medium">
                <span>Meta Pixel ID</span>
                <Input
                  value={metaPixelId}
                  onChange={(e) => setMetaPixelId(e.target.value)}
                  placeholder="Enter Pixel ID"
                  autoComplete="off"
                />
              </label>
              <label className="block space-y-1 text-xs font-medium">
                <span>
                  Conversions API token{" "}
                  {current.meta_capi_configured ? "(stored securely)" : ""}
                </span>
                <Input
                  type="password"
                  value={metaCapiToken}
                  onChange={(e) => setMetaCapiToken(e.target.value)}
                  placeholder={
                    current.meta_capi_configured
                      ? "Leave blank to keep saved token"
                      : "Paste server CAPI token"
                  }
                  autoComplete="new-password"
                />
              </label>
              {current.meta_capi_configured && (
                <label className="flex items-center gap-2 text-xs text-ui-fg-subtle">
                  <Checkbox
                    checked={clearMetaToken}
                    onCheckedChange={(v) => setClearMetaToken(Boolean(v))}
                  />
                  <span>Clear saved Meta CAPI token</span>
                </label>
              )}
            </Container>

            <Container className="space-y-4 p-5">
              <div className="flex items-center justify-between gap-2">
                <Heading level="h2" className="text-base">
                  TikTok Ads
                </Heading>
                <Badge color={current.tiktok_pixel_id ? "green" : "grey"}>
                  {current.tiktok_pixel_id ? "Pixel set" : "Waiting for ID"}
                </Badge>
              </div>
              <label className="block space-y-1 text-xs font-medium">
                <span>TikTok Pixel ID</span>
                <Input
                  value={tiktokPixelId}
                  onChange={(e) => setTiktokPixelId(e.target.value)}
                  placeholder="Enter Pixel ID"
                  autoComplete="off"
                />
              </label>
              <label className="block space-y-1 text-xs font-medium">
                <span>
                  Events API token{" "}
                  {current.tiktok_events_configured ? "(stored securely)" : ""}
                </span>
                <Input
                  type="password"
                  value={tiktokEventsToken}
                  onChange={(e) => setTiktokEventsToken(e.target.value)}
                  placeholder={
                    current.tiktok_events_configured
                      ? "Leave blank to keep saved token"
                      : "Paste server Events API token"
                  }
                  autoComplete="new-password"
                />
              </label>
              {current.tiktok_events_configured && (
                <label className="flex items-center gap-2 text-xs text-ui-fg-subtle">
                  <Checkbox
                    checked={clearTiktokToken}
                    onCheckedChange={(v) => setClearTiktokToken(Boolean(v))}
                  />
                  <span>Clear saved TikTok token</span>
                </label>
              )}
            </Container>

            <Container className="space-y-4 p-5">
              <div className="flex items-center justify-between gap-2">
                <Heading level="h2" className="text-base">
                  Google Analytics &amp; Ads
                </Heading>
                <Badge color={current.ga4_measurement_id ? "green" : "grey"}>
                  {current.ga4_measurement_id ? "GA4 set" : "Waiting for ID"}
                </Badge>
              </div>
              <label className="block space-y-1 text-xs font-medium">
                <span>GA4 Measurement ID</span>
                <Input
                  value={ga4Id}
                  onChange={(e) => setGa4Id(e.target.value)}
                  placeholder="G-XXXXXXXXXX"
                  autoComplete="off"
                />
              </label>
              <label className="block space-y-1 text-xs font-medium">
                <span>Google Ads Conversion ID</span>
                <Input
                  value={googleAdsId}
                  onChange={(e) => setGoogleAdsId(e.target.value)}
                  placeholder="AW-XXXXXXXXXX"
                  autoComplete="off"
                />
              </label>
              <label className="block space-y-1 text-xs font-medium">
                <span>Conversion label</span>
                <Input
                  value={googleAdsLabel}
                  onChange={(e) => setGoogleAdsLabel(e.target.value)}
                  placeholder="Optional label"
                  autoComplete="off"
                />
              </label>
            </Container>
          </div>

          {saveMutation.isError && (
            <p className="text-xs text-ui-fg-error" role="alert">
              Could not save marketing settings: {saveMutation.error.message}
            </p>
          )}
          {savedNotice && (
            <p className="text-xs text-ui-fg-base" role="status">
              {savedNotice}
            </p>
          )}

          <div className="flex justify-end">
            <Button
              isLoading={saveMutation.isPending}
              disabled={saveMutation.isPending}
              onClick={() => saveMutation.mutate()}
            >
              Save marketing settings
            </Button>
          </div>
        </div>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Marketing & pixels",
  rank: 95,
  permissions: "marketing_settings:manage",
})

export default MarketingSettingsPage
