import { MedusaError } from "@medusajs/framework/utils"
import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { customerDataRequestResolutionSchema } from "../../../../modules/luxe-customer-data-requests/validation"
import { resolveCustomerDataDeletionRequestWorkflow } from "../../../../workflows/luxe-customer-data-requests"

export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const parsed = customerDataRequestResolutionSchema.safeParse(req.body)
  if (!parsed.success) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      parsed.error.message,
    )
  }

  const actorId = req.auth_context?.actor_id
  if (typeof actorId !== "string") {
    throw new MedusaError(
      MedusaError.Types.UNAUTHORIZED,
      "An admin user is required to update a deletion request.",
    )
  }

  const { result } = await resolveCustomerDataDeletionRequestWorkflow(
    req.scope,
  ).run({
    input: {
      id: req.params.id,
      ...parsed.data,
      reviewed_by: actorId,
    },
  })
  res.json({ request: result.request })
}
