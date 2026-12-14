import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { deleteAdSpendEntryWorkflow } from "../../../../../workflows/luxe-marketing"

export async function DELETE(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const { result } = await deleteAdSpendEntryWorkflow(req.scope).run({
    input: { id: req.params.id },
  })
  res.json(result)
}
