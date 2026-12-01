import { MedusaError } from "@medusajs/framework/utils"
import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { LUXE_LOOKS_MODULE } from "../../../../modules/luxe-looks/constants"
import type LuxeLooksModuleService from "../../../../modules/luxe-looks/service"

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const service = req.scope.resolve<LuxeLooksModuleService>(LUXE_LOOKS_MODULE)
  const look = await service.retrieveLook(req.params.id)
  if (look.status !== "published") {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Look "${req.params.id}" was not found.`,
    )
  }

  const items = await service.listLookItems({ look_id: look.id })
  res.json({
    look: {
      ...look,
      items: items.sort((left, right) => left.position - right.position),
    },
  })
}
