import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { LUXE_CONTENT_BLOCKS_MODULE } from "../../../modules/luxe-content-blocks/constants"
import type LuxeContentBlocksService from "../../../modules/luxe-content-blocks/service"
import { createSaleScheduleWorkflow } from "../../../workflows/luxe-content-blocks"

const CreateSaleScheduleSchema = z.object({
  name: z.string().trim().min(1).max(160),
  target_type: z.enum(["product", "collection", "promo_code"]),
  target_id: z.string().trim().min(1).max(160),
  discount_percent: z.number().min(1).max(90).nullable().optional(),
  compare_at_active: z.boolean().optional(),
  status: z.enum(["draft", "active", "paused", "ended"]).default("draft"),
  starts_at: z.string().datetime().nullable().optional(),
  ends_at: z.string().datetime().nullable().optional(),
})

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const service = req.scope.resolve<LuxeContentBlocksService>(
    LUXE_CONTENT_BLOCKS_MODULE,
  )
  const saleSchedules = await service.listSaleSchedules({})
  res.json({ sale_schedules: saleSchedules })
}

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const parsed = CreateSaleScheduleSchema.safeParse(req.body)
  if (!parsed.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, parsed.error.message)
  }

  const startsAt = parsed.data.starts_at ? new Date(parsed.data.starts_at) : null
  const endsAt = parsed.data.ends_at ? new Date(parsed.data.ends_at) : null
  if (startsAt && endsAt && endsAt < startsAt) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Sale end time must be after start time.",
    )
  }

  const { result } = await createSaleScheduleWorkflow(req.scope).run({
    input: {
      ...parsed.data,
      starts_at: startsAt,
      ends_at: endsAt,
    },
  })

  res.status(201).json({ sale_schedule: result.schedule })
}
