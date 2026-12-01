import { z } from "@medusajs/framework/zod"

export const reviewSubmissionSchema = z.object({
  order_id: z.string().min(1),
  product_id: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  fit_feedback: z
    .enum(["runs_small", "true_to_size", "runs_large"])
    .nullable()
    .optional(),
  review_text: z.string().trim().max(4000).nullable().optional(),
})

export const reviewModerationSchema = z.object({
  status: z.enum(["approved", "hidden", "rejected"]),
  moderation_reason: z.string().trim().max(1000).nullable().optional(),
})

export const adminReviewCreateSchema = reviewSubmissionSchema.extend({
  customer_id: z.string().min(1),
})

export const adminReviewUpdateSchema = z
  .object({
    rating: z.number().int().min(1).max(5).optional(),
    fit_feedback: z
      .enum(["runs_small", "true_to_size", "runs_large"])
      .nullable()
      .optional(),
    review_text: z.string().trim().max(4000).nullable().optional(),
    status: z.enum(["pending", "approved", "hidden", "rejected"]).optional(),
    moderation_reason: z.string().trim().max(1000).nullable().optional(),
  })
  .superRefine((value, context) => {
    if (
      (value.status === "hidden" || value.status === "rejected") &&
      !value.moderation_reason
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "A moderation reason is required when hiding or rejecting a review.",
        path: ["moderation_reason"],
      })
    }
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one review field is required.",
  })
