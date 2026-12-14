import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { reorderContentBlocksWorkflow } from "../../../../workflows/luxe-content-blocks"

const ReorderSchema = z.object({
  ordered_ids: z.array(z.string().min(1)).min(1),
})

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const parsed = ReorderSchema.safeParse(req.body)
  if (!parsed.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, parsed.error.message)
  }

  const { result } = await reorderContentBlocksWorkflow(req.scope).run({
    input: parsed.data,
  })
  res.json({ content_blocks: result.blocks })
}
