import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import {
  deleteSaleScheduleWorkflow,
  updateSaleScheduleWorkflow,
  type SaleScheduleInput,
} from "../../../../workflows/luxe-content-blocks"

const UpdateSaleScheduleSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  target_type: z.enum(["product", "collection", "promo_code"]).optional(),
  target_id: z.string().trim().min(1).max(160).optional(),
  discount_percent: z.number().min(1).max(90).nullable().optional(),
  compare_at_active: z.boolean().optional(),
  status: z.enum(["draft", "active", "paused", "ended"]).optional(),
  starts_at: z.string().datetime().nullable().optional(),
  ends_at: z.string().datetime().nullable().optional(),
})

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const parsed = UpdateSaleScheduleSchema.safeParse(req.body)
  if (!parsed.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, parsed.error.message)
  }

  const { starts_at, ends_at, ...rest } = parsed.data
  const patch: Partial<SaleScheduleInput> = {
    ...rest,
    ...(starts_at !== undefined
      ? { starts_at: starts_at ? new Date(starts_at) : null }
      : {}),
    ...(ends_at !== undefined
      ? { ends_at: ends_at ? new Date(ends_at) : null }
      : {}),
  }

  if (patch.starts_at && patch.ends_at && patch.ends_at < patch.starts_at) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Sale end time must be after start time.",
    )
  }

  const { result } = await updateSaleScheduleWorkflow(req.scope).run({
    input: { id: req.params.id, patch },
  })
  res.json({ sale_schedule: result.schedule })
}

export async function DELETE(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const { result } = await deleteSaleScheduleWorkflow(req.scope).run({
    input: { id: req.params.id },
  })
  res.json(result)
}
