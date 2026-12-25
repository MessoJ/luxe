"use server"

import { sdk } from "@lib/config"
import { z } from "zod"

const StorefrontSettingsSchema = z.object({
  free_delivery_threshold: z.object({
    amount: z.number().positive(),
    currency_code: z.literal("kes"),
    basis: z.literal("discounted_tax_inclusive_item_subtotal"),
  }),
  delivery_progress_wording: z.object({
    below_threshold: z.string(),
    reached_threshold: z.string(),
  }),
  lookbook_autoplay: z.object({
    enabled: z.boolean(),
    interval_ms: z.number().int().min(1000).max(60000),
  }),
  category_pill_visibility_threshold: z.number().int().min(1).max(100),
  complete_the_look_pair_rules: z.array(
    z.object({
      source_category_handle: z.string(),
      suggested_category_handles: z.array(z.string()),
    })
  ),
  cart_suggestion_limit: z.number().int().min(0).max(12),
  homepage_editorial_image_url: z.string().url().nullable().optional(),
  mannequin_skin_tone: z
    .enum(["warm-brown", "deep", "tan", "fair", "espresso", "cocoa", "caramel", "honey"])
    .optional()
    .default("warm-brown"),
  show_3d_tryon: z.boolean().optional().default(true),
  hero_show_captions: z.boolean().optional().default(false),
  whatsapp_concierge: z
    .object({
      enabled: z.boolean().default(true),
      phone_e164: z.string().default("254700123456"),
      default_greeting: z
        .string()
        .default("Hi Luxe & Lace, I'd like help choosing a piece."),
    })
    .optional()
    .default({
      enabled: true,
      phone_e164: "254700123456",
      default_greeting: "Hi Luxe & Lace, I'd like help choosing a piece.",
    }),
})

export type StorefrontSettings = z.infer<typeof StorefrontSettingsSchema>

export async function getStorefrontSettings(): Promise<StorefrontSettings> {
  const response = await sdk.client.fetch<unknown>(
    "/store/storefront-settings",
    {
      method: "GET",
      cache: "force-cache",
      next: { revalidate: 300, tags: ["storefront-settings", "storefront"] },
    }
  )

  return StorefrontSettingsSchema.parse(response)
}
