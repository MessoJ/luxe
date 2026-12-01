import { MedusaError } from "@medusajs/framework/utils"
import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { LUXE_LOOKS_MODULE } from "../../../../modules/luxe-looks/constants"
import type LuxeLooksModuleService from "../../../../modules/luxe-looks/service"
import { lookUpdateSchema } from "../../../../modules/luxe-looks/validation"
import {
  deleteLookWithItemsWorkflow,
  updateLookWithItemsWorkflow,
} from "../../../../workflows/luxe-look-mutations"

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const service = req.scope.resolve<LuxeLooksModuleService>(LUXE_LOOKS_MODULE)
  const look = await service.retrieveLook(req.params.id)
  const items = await service.listLookItems({ look_id: look.id })

  res.json({
    look: {
      ...look,
      items: items.sort((left, right) => left.position - right.position),
    },
  })
}

export async function PATCH(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const parsed = lookUpdateSchema.safeParse(req.body)
  if (!parsed.success) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      parsed.error.message,
    )
  }

  const service = req.scope.resolve<LuxeLooksModuleService>(LUXE_LOOKS_MODULE)
  const { items, ...updates } = parsed.data
  const { result } = await updateLookWithItemsWorkflow(req.scope).run({
    input: { id: req.params.id, updates, items },
  })

  res.json({
    look: {
      ...result.look,
      items: result.items.sort((left, right) => left.position - right.position),
    },
  })
}

export const POST = PATCH

export async function DELETE(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const service = req.scope.resolve<LuxeLooksModuleService>(LUXE_LOOKS_MODULE)
  const { result: look } = await deleteLookWithItemsWorkflow(req.scope).run({
    input: { id: req.params.id },
  })

  res.status(200).json({ id: look.id, deleted: true })
}
