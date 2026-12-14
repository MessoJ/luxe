import { z } from "@medusajs/framework/zod"

export const lookItemSchema = z.object({
  product_id: z.string().min(1),
  label: z.string().trim().min(1).max(120),
  position: z.number().int().min(1).max(3),
  quantity: z.number().int().min(1).max(1).default(1),
})

export const lookHotspotSchema = z.object({
  look_item_id: z.string().min(1),
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
})

export const lookHotspotsSchema = z.object({
  points: z.array(lookHotspotSchema).max(3),
}).superRefine((hotspots, context) => {
  const lookItemIds = hotspots.points.map((point) => point.look_item_id)
  if (new Set(lookItemIds).size !== lookItemIds.length) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "A look piece can only have one hotspot.",
      path: ["points"],
    })
  }
})

const lookFieldsSchema = z.object({
  look_number: z.string().trim().regex(/^Look \d{2,}$/),
  title: z.string().trim().min(1).max(160),
  handle: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  subtitle: z.string().trim().max(240).nullable().optional(),
  sort_order: z.number().int().min(0).max(10000).default(0),
  description: z.string().trim().max(2000).nullable().optional(),
  hero_image_url: z.string().url().nullable().optional(),
  cutout_image_url: z.string().url().nullable().optional(),
  hotspots: lookHotspotsSchema.default({ points: [] }),
  metadata: z.record(z.string(), z.unknown()).nullable().optional(),
  bundle_price_kes: z.number().int().positive(),
  compare_at_price_kes: z.number().int().positive().nullable().optional(),
  status: z.enum(["draft", "published", "archived"]).default("draft"),
})

export const lookInputSchema = lookFieldsSchema
  .extend({
    items: z.array(lookItemSchema).min(2).max(3),
  })
  .superRefine((look, context) => {
    if (look.hotspots.points.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Save the look before placing hotspots on its pieces.",
        path: ["hotspots"],
      })
    }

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
    sort_order: z.number().int().min(0).max(10000).optional(),
    status: z.enum(["draft", "published", "archived"]).optional(),
    hotspots: lookHotspotsSchema.optional(),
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
