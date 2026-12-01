import { MedusaError } from "@medusajs/framework/utils"
import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { LUXE_WISHLIST_MODULE } from "../../../../modules/luxe-wishlist/constants"
import type LuxeWishlistModuleService from "../../../../modules/luxe-wishlist/service"
import { wishlistItemUpdateSchema } from "../../../../modules/luxe-wishlist/validation"
import { luxeEntityMutationWorkflow } from "../../../../workflows/luxe-entity-mutations"

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const service = req.scope.resolve<LuxeWishlistModuleService>(LUXE_WISHLIST_MODULE)
  res.json({ item: await service.retrieveWishlistItem(req.params.id) })
}

export async function PATCH(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const parsed = wishlistItemUpdateSchema.safeParse(req.body)
  if (!parsed.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, parsed.error.message)
  }
  const { result: item } = await luxeEntityMutationWorkflow(req.scope).run({
    input: {
      entity: "wishlist",
      action: "update",
      id: req.params.id,
      data: parsed.data,
    },
  })
  res.json({ item })
}

export const POST = PATCH

export async function DELETE(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const { result: item } = await luxeEntityMutationWorkflow(req.scope).run({
    input: { entity: "wishlist", action: "delete", id: req.params.id },
  })
  res.status(200).json({ id: item.id, deleted: true })
}
