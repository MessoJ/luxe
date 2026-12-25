"use server"

import { sdk } from "@lib/config"

export type StoreContentBlock = {
  id: string
  slot: "announcement_bar" | "homepage_hero" | "promo_banner"
  title: string
  body: string
  cta_label: string | null
  link_target: string | null
  position: number
  status: "draft" | "published"
  starts_at: string | null
  ends_at: string | null
  image_url: string | null
  metadata: Record<string, unknown> | null
}

export type PublicMarketingConfig = {
  meta_pixel_id: string | null
  tiktok_pixel_id: string | null
  ga4_measurement_id: string | null
  google_ads_conversion_id: string | null
  google_ads_conversion_label: string | null
  intimate_apparel_policy_confirmed: boolean
}

export async function getActiveContentBlocks(
  slot?: StoreContentBlock["slot"]
): Promise<StoreContentBlock[]> {
  try {
    const response = await sdk.client.fetch<{
      content_blocks?: StoreContentBlock[]
    }>(
      slot
        ? `/store/content-blocks?slot=${encodeURIComponent(slot)}`
        : "/store/content-blocks",
      {
        cache: "force-cache",
        next: { revalidate: 300, tags: ["content-blocks", "storefront"] },
      }
    )
    return response.content_blocks ?? []
  } catch {
    return []
  }
}

export async function getPublicMarketingConfig(): Promise<PublicMarketingConfig | null> {
  try {
    const response = await sdk.client.fetch<{
      marketing?: PublicMarketingConfig
    }>("/store/marketing/config", {
      cache: "force-cache",
      next: { revalidate: 300, tags: ["marketing-config", "storefront"] },
    })
    return response.marketing ?? null
  } catch {
    return null
  }
}
