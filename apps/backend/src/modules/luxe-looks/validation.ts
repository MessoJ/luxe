import { z } from "@medusajs/framework/zod"

export const lookItemSchema = z.object({
  product_id: z.string().min(1),
  label: z.string().trim().min(1).max(120),
  position: z.number().int().min(1).max(3),
  quantity: z.number().int().min(1).max(1).default(1),
})

const lookFieldsSchema = z.object({
  look_number: z.string().trim().regex(/^Look 0[1-3]$/),
  title: z.string().trim().min(1).max(160),
  handle: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  description: z.string().trim().max(2000).nullable().optional(),
  hero_image_url: z.string().url().nullable().optional(),
  bundle_price_kes: z.number().int().positive(),
  compare_at_price_kes: z.number().int().positive().nullable().optional(),
  status: z.enum(["draft", "published", "archived"]).default("draft"),
})

export const lookInputSchema = lookFieldsSchema
  .extend({
    items: z.array(lookItemSchema).min(2).max(3),
  })
  .superRefine((look, context) => {
    const positions = look.items.map((item) => item.position)
    if (new Set(positions).size !== positions.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Each look piece must have a unique position.",
        path: ["items"],
      })
    }
    if (
      look.compare_at_price_kes != null &&
      look.compare_at_price_kes < look.bundle_price_kes
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "The compare-at price cannot be lower than the bundle price.",
        path: ["compare_at_price_kes"],
      })
    }
  })

export const lookUpdateSchema = lookFieldsSchema
  .partial()
  .extend({
    items: z.array(lookItemSchema).min(2).max(3).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one look field or piece is required.",
  })

export const bundleCartInputSchema = z.object({
  cart_id: z.string().min(1),
  pieces: z
    .array(
      z.object({
        look_item_id: z.string().min(1),
        variant_id: z.string().min(1),
      }),
    )
    .min(2)
    .max(3),
})

export type LookInput = z.infer<typeof lookInputSchema>
export type BundleCartInput = z.infer<typeof bundleCartInputSchema>
