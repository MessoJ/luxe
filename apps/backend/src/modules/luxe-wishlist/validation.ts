import { z } from "@medusajs/framework/zod"

export const wishlistItemSchema = z.object({
  product_id: z.string().min(1),
  variant_id: z.string().min(1).nullable().optional(),
})

export const adminWishlistItemSchema = wishlistItemSchema.extend({
  customer_id: z.string().min(1),
})

export const wishlistItemUpdateSchema = z
  .object({
    product_id: z.string().min(1).optional(),
    variant_id: z.string().min(1).nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one wishlist field is required.",
  })
