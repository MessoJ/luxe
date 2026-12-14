import { z } from "@medusajs/framework/zod"

export const customerDataRequestResolutionSchema = z.strictObject({
  status: z.enum(["in_review", "completed", "rejected"]),
  resolution_note: z.string().trim().min(1).max(1000),
})

export type CustomerDataRequestStatus =
  | "pending"
  | "in_review"
  | "completed"
  | "rejected"

const allowedTransitions: Record<
  CustomerDataRequestStatus,
  CustomerDataRequestStatus[]
> = {
  pending: ["in_review", "rejected"],
  in_review: ["completed", "rejected"],
  completed: [],
  rejected: [],
}

export function canTransitionCustomerDataRequest(
  from: CustomerDataRequestStatus,
  to: CustomerDataRequestStatus,
): boolean {
  return allowedTransitions[from].includes(to)
}
