import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import {
  Garment3dConfigSchema,
  resolveProductGarment3d,
} from "../../../../lib/luxe-garment-3d"
import { revalidateStorefrontContentBlocks } from "../../../../workflows/luxe-content-blocks"

export async function PATCH(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const id = req.params.id
  if (!id) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Product id is required.",
    )
  }

  const parsed = Garment3dConfigSchema.safeParse(req.body)
  if (!parsed.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, parsed.error.message)
  }

  const productModule = req.scope.resolve(Modules.PRODUCT)
  const product = await productModule.retrieveProduct(id, {
    relations: ["categories"],
  })
  if (!product) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Product "${id}" was not found.`,
    )
  }

  const existingMetadata =
    product.metadata &&
    typeof product.metadata === "object" &&
    !Array.isArray(product.metadata)
      ? { ...(product.metadata as Record<string, unknown>) }
      : {}

  existingMetadata.garment_3d = parsed.data

  const updated = await productModule.updateProducts(id, {
    metadata: existingMetadata,
  })

  await revalidateStorefrontContentBlocks(["storefront"])

  res.json({
    product_id: updated.id,
    garment_3d: resolveProductGarment3d({
      ...product,
      metadata: existingMetadata,
    }),
  })
}

export const POST = PATCH
