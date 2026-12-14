import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { scanFitPreviewAssets } from "../../../lib/luxe-fit-preview-fs"
import { resolveProductGarment3d } from "../../../lib/luxe-garment-3d"

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const productModule = req.scope.resolve(Modules.PRODUCT)
  const products = await productModule.listProducts(
    {},
    {
      relations: ["categories", "options", "options.values", "variants"],
      take: 200,
    },
  )

  res.json({
    products: products.map((product) => ({
      id: product.id,
      title: product.title,
      handle: product.handle,
      thumbnail: product.thumbnail ?? null,
      status: product.status,
      categories: (product.categories ?? []).map((cat) => ({
        id: cat.id,
        handle: cat.handle,
        name: cat.name,
      })),
      options: (product.options ?? []).map((option) => ({
        id: option.id,
        title: option.title,
        values: (option.values ?? []).map((value) => value.value),
      })),
      garment_3d: resolveProductGarment3d(product),
      fit_preview_assets: scanFitPreviewAssets(product.id, product.handle),
    })),
  })
}

