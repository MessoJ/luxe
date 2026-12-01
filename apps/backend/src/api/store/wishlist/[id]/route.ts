import { MedusaError } from "@medusajs/framework/utils"
import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { LUXE_WISHLIST_MODULE } from "../../../../modules/luxe-wishlist/constants"
import type LuxeWishlistModuleService from "../../../../modules/luxe-wishlist/service"
import { requireCustomerId } from "../../../../lib/customer-identity"
import { luxeEntityMutationWorkflow } from "../../../../workflows/luxe-entity-mutations"

export async function DELETE(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const customerId = requireCustomerId(req)
  const service = req.scope.resolve<LuxeWishlistModuleService>(LUXE_WISHLIST_MODULE)
  const item = await service.retrieveWishlistItem(req.params.id)
  if (item.customer_id !== customerId) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Wishlist item "${req.params.id}" was not found.`,
    )
  }

  await luxeEntityMutationWorkflow(req.scope).run({
    input: { entity: "wishlist", action: "delete", id: item.id },
  })
  res.status(200).json({ id: item.id, deleted: true })
}
