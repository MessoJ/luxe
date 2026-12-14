import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import {
  CONTENT_BLOCK_SLOTS,
  CONTENT_BLOCK_STATUSES,
  LUXE_CONTENT_BLOCKS_MODULE,
} from "../../../../modules/luxe-content-blocks/constants"
import type LuxeContentBlocksService from "../../../../modules/luxe-content-blocks/service"
import {
  deleteContentBlockWorkflow,
  updateContentBlockWorkflow,
  type ContentBlockInput,
} from "../../../../workflows/luxe-content-blocks"

const UpdateContentBlockSchema = z.object({
  slot: z.enum(CONTENT_BLOCK_SLOTS).optional(),
  title: z.string().trim().min(1).max(160).optional(),
  body: z.string().trim().min(1).max(500).optional(),
  cta_label: z.string().trim().max(80).nullable().optional(),
  link_target: z.string().trim().max(300).nullable().optional(),
  position: z.number().int().min(0).max(1000).optional(),
  status: z.enum(CONTENT_BLOCK_STATUSES).optional(),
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
  const block = await service.retrieveContentBlock(req.params.id)
  res.json({ content_block: block })
}

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const parsed = UpdateContentBlockSchema.safeParse(req.body)
  if (!parsed.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, parsed.error.message)
  }

  const { starts_at, ends_at, ...rest } = parsed.data
  const patch: Partial<ContentBlockInput> = {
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
      "End time must be after the start time.",
    )
  }

  const { result } = await updateContentBlockWorkflow(req.scope).run({
    input: { id: req.params.id, patch },
  })
  res.json({ content_block: result.block })
}

export async function DELETE(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const { result } = await deleteContentBlockWorkflow(req.scope).run({
    input: { id: req.params.id },
  })
  res.json(result)
}
