import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { LUXE_LOOKS_MODULE } from "../../../modules/luxe-looks/constants"
import type LuxeLooksModuleService from "../../../modules/luxe-looks/service"

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const service = req.scope.resolve<LuxeLooksModuleService>(LUXE_LOOKS_MODULE)
  const [unsortedLooks, items] = await Promise.all([
    service.listLooks({ status: "published" }),
    service.listLookItems(),
  ])
  const looks = unsortedLooks.sort(
    (left, right) => left.sort_order - right.sort_order,
  )
  const publishedIds = new Set(looks.map((look) => look.id))

  res.json({
    looks: looks.map((look) => ({
      ...look,
      items: items
        .filter((item) => publishedIds.has(item.look_id) && item.look_id === look.id)
        .sort((left, right) => left.position - right.position),
    })),
  })
}
