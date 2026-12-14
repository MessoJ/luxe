import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import {
  CONTENT_BLOCK_SLOTS,
  CONTENT_BLOCK_STATUSES,
  LUXE_CONTENT_BLOCKS_MODULE,
} from "../../../modules/luxe-content-blocks/constants"
import { sortContentBlocks } from "../../../modules/luxe-content-blocks/schedule"
import type LuxeContentBlocksService from "../../../modules/luxe-content-blocks/service"
import { createContentBlockWorkflow } from "../../../workflows/luxe-content-blocks"

const CreateContentBlockSchema = z.object({
  slot: z.enum(CONTENT_BLOCK_SLOTS).default("promo_banner"),
  title: z.string().trim().min(1).max(160),
  body: z.string().trim().min(1).max(500),
  cta_label: z.string().trim().max(80).nullable().optional(),
  link_target: z.string().trim().max(300).nullable().optional(),
  position: z.number().int().min(0).max(1000).optional(),
  status: z.enum(CONTENT_BLOCK_STATUSES).default("draft"),
  starts_at: z.string().datetime().nullable().optional(),
  ends_at: z.string().datetime().nullable().optional(),
  image_url: z.string().url().nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).nullable().optional(),
})

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const service = req.scope.resolve<LuxeContentBlocksService>(
    LUXE_CONTENT_BLOCKS_MODULE,
  )
  const [blocks, saleSchedules] = await Promise.all([
    service.listContentBlocks({}),
    service.listSaleSchedules({}),
  ])

  res.json({
    content_blocks: sortContentBlocks(blocks),
    sale_schedules: saleSchedules,
  })
}

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const parsed = CreateContentBlockSchema.safeParse(req.body)
  if (!parsed.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, parsed.error.message)
  }

  const startsAt = parsed.data.starts_at ? new Date(parsed.data.starts_at) : null
  const endsAt = parsed.data.ends_at ? new Date(parsed.data.ends_at) : null
  if (startsAt && endsAt && endsAt.getTime() < startsAt.getTime()) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "End time must be after the start time.",
    )
  }

  const { result } = await createContentBlockWorkflow(req.scope).run({
    input: {
      slot: parsed.data.slot,
      title: parsed.data.title,
      body: parsed.data.body,
      cta_label: parsed.data.cta_label ?? null,
      link_target: parsed.data.link_target ?? null,
      position: parsed.data.position ?? 0,
      status: parsed.data.status,
      starts_at: startsAt,
      ends_at: endsAt,
      image_url: parsed.data.image_url ?? null,
      metadata: parsed.data.metadata ?? null,
    },
  })

  res.status(201).json({ content_block: result.block })
}
