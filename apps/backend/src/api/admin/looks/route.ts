import { MedusaError } from "@medusajs/framework/utils"
import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { LUXE_LOOKS_MODULE } from "../../../modules/luxe-looks/constants"
import type LuxeLooksModuleService from "../../../modules/luxe-looks/service"
import { lookInputSchema } from "../../../modules/luxe-looks/validation"
import { createLookWithItemsWorkflow } from "../../../workflows/luxe-look-mutations"

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const service = req.scope.resolve<LuxeLooksModuleService>(LUXE_LOOKS_MODULE)
  const looks = (await service.listLooks()).sort(
    (left, right) => left.sort_order - right.sort_order,
  )
  const items = await service.listLookItems()

  res.json({
    looks: looks.map((look) => ({
      ...look,
      items: items
        .filter((item) => item.look_id === look.id)
        .sort((left, right) => left.position - right.position),
    })),
  })
}

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const parsed = lookInputSchema.safeParse(req.body)
  if (!parsed.success) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      parsed.error.message,
    )
  }

  const { items, ...lookData } = parsed.data
  const { result } = await createLookWithItemsWorkflow(req.scope).run({
    input: { look: lookData, items },
  })

  res.status(201).json({ look: { ...result.look, items: result.items } })
}
