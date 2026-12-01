import { MedusaError } from "@medusajs/framework/utils"
import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { LUXE_WISHLIST_MODULE } from "../../../modules/luxe-wishlist/constants"
import type LuxeWishlistModuleService from "../../../modules/luxe-wishlist/service"
import { adminWishlistItemSchema } from "../../../modules/luxe-wishlist/validation"
import { luxeEntityMutationWorkflow } from "../../../workflows/luxe-entity-mutations"

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const service = req.scope.resolve<LuxeWishlistModuleService>(LUXE_WISHLIST_MODULE)
  res.json({ items: await service.listWishlistItems() })
}

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const parsed = adminWishlistItemSchema.safeParse(req.body)
  if (!parsed.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, parsed.error.message)
  }
  const { result: item } = await luxeEntityMutationWorkflow(req.scope).run({
    input: {
      entity: "wishlist",
      action: "create",
      data: {
        ...parsed.data,
        variant_id: parsed.data.variant_id ?? null,
      },
    },
  })
  res.status(201).json({ item })
}
