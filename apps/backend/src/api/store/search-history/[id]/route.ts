import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { requireCustomerId } from "../../../../lib/customer-identity"
import { luxeSearchHistoryMutationWorkflow } from "../../../../workflows/luxe-search-history-mutations"

export async function DELETE(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const identity = { customer_id: requireCustomerId(req) }

  const { result } = await luxeSearchHistoryMutationWorkflow(
    req.scope,
  ).run({
    input: {
      action: "delete-owned",
      id: req.params.id,
      identity,
    },
  })
  if (!("entry" in result)) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Search history deletion returned an invalid result.",
    )
  }
  res.status(200).json({ id: result.entry.id, deleted: true })
}
