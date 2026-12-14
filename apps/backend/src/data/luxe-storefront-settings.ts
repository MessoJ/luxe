import { z } from "@medusajs/framework/zod"

export const StorefrontSettingsSchema = z
  .object({
    free_delivery_threshold: z.object({
      amount: z.number().int().positive(),
      currency_code: z.literal("kes"),
      basis: z.literal("discounted_tax_inclusive_item_subtotal"),
    }),
    delivery_progress_wording: z
      .object({
        below_threshold: z
          .string()
          .trim()
          .min(1)
          .max(160)
          .refine((value) => value.includes("{amount}"), {
            message: "Below-threshold wording must include {amount}.",
          }),
        reached_threshold: z.string().trim().min(1).max(160),
      })
      .superRefine((wording, context) => {
        for (const [key, value] of Object.entries(wording)) {
          if (/free shipping included/i.test(value)) {
            context.addIssue({
              code: z.ZodIssueCode.custom,
              message: "Progress wording cannot promise free shipping.",
              path: [key],
            })
          }
        }
      }),
    lookbook_autoplay: z.object({
      enabled: z.boolean(),
      interval_ms: z.number().int().min(3000).max(20000),
    }),
    mannequin_skin_tone: z
      .enum(["warm-brown", "deep", "tan", "fair", "espresso", "cocoa", "caramel", "honey"])
      .default("warm-brown"),
    show_3d_tryon: z.boolean().default(true),
    hero_show_captions: z.boolean().default(false),
    category_pill_visibility_threshold: z.number().int().min(1).max(50),
    complete_the_look_pair_rules: z.array(
      z.object({
        source_category_handle: z
          .string()
          .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
        suggested_category_handles: z
          .array(z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/))
          .max(20),
      }),
    ),
    cart_suggestion_limit: z.number().int().min(0).max(8),
    homepage_editorial_image_url: z.string().url().nullable().optional(),
    whatsapp_concierge: z
      .object({
        enabled: z.boolean().default(true),
        phone_e164: z
          .string()
          .trim()
          .regex(/^\d{7,15}$/, "WhatsApp phone must be 7-15 digits without +")
          .default("254700123456"),
        default_greeting: z
          .string()
          .trim()
          .min(1)
          .max(240)
          .default("Hi Luxe & Lace, I'd like help choosing a piece."),
      })
      .optional()
      .default({
        enabled: true,
        phone_e164: "254700123456",
        default_greeting: "Hi Luxe & Lace, I'd like help choosing a piece.",
      }),
    whatsapp_admin_alerts: z
      .object({
        enabled: z.boolean().default(true),
        recipient_phones: z
          .array(z.string().trim().regex(/^\d{7,15}$/))
          .max(10)
          .default(["254700123456"]),
        triggers: z
          .object({
            order_placed: z.boolean().default(true),
            payment_issue: z.boolean().default(true),
            return_requested: z.boolean().default(true),
            shipment_exception: z.boolean().default(true),
            data_deletion_request: z.boolean().default(true),
          })
          .default({
            order_placed: true,
            payment_issue: true,
            return_requested: true,
            shipment_exception: true,
            data_deletion_request: true,
          }),
      })
      .optional()
      .default({
        enabled: true,
        recipient_phones: ["254700123456"],
        triggers: {
          order_placed: true,
          payment_issue: true,
          return_requested: true,
          shipment_exception: true,
          data_deletion_request: true,
        },
      }),
  })
  .superRefine((settings, context) => {
    const sourceHandles = settings.complete_the_look_pair_rules.map(
      (rule) => rule.source_category_handle,
    )
    if (new Set(sourceHandles).size !== sourceHandles.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Each source category can only have one pair rule.",
        path: ["complete_the_look_pair_rules"],
      })
    }
  })

export type StorefrontSettings = z.infer<typeof StorefrontSettingsSchema>

const DEFAULT_FREE_DELIVERY_THRESHOLD_KES = 5000

export const DEFAULT_STOREFRONT_SETTINGS: StorefrontSettings = {
  free_delivery_threshold: {
    amount: DEFAULT_FREE_DELIVERY_THRESHOLD_KES,
    currency_code: "kes",
    basis: "discounted_tax_inclusive_item_subtotal",
  },
  delivery_progress_wording: {
    below_threshold: "{amount} away from free standard delivery",
    reached_threshold: "Free standard delivery available on eligible methods",
  },
  lookbook_autoplay: {
    enabled: true,
    interval_ms: 6500,
  },
  mannequin_skin_tone: "warm-brown",
  show_3d_tryon: true,
  hero_show_captions: false,
  category_pill_visibility_threshold: 6,
  complete_the_look_pair_rules: [],
  cart_suggestion_limit: 4,
  whatsapp_concierge: {
    enabled: true,
    phone_e164: "254700123456",
    default_greeting: "Hi Luxe & Lace, I'd like help choosing a piece.",
  },
  whatsapp_admin_alerts: {
    enabled: true,
    recipient_phones: ["254700123456"],
    triggers: {
      order_placed: true,
      payment_issue: true,
      return_requested: true,
      shipment_exception: true,
      data_deletion_request: true,
    },
  },
}
