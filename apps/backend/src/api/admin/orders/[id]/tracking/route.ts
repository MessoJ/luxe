import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { LUXE_ORDER_TRACKING_MODULE } from "../../../../../modules/luxe-order-tracking/constants"
import type LuxeOrderTrackingModuleService from "../../../../../modules/luxe-order-tracking/service"
import { shipmentUpdateSchema } from "../../../../../modules/luxe-order-tracking/validation"
import { updateOrderShipmentWorkflow } from "../../../../../workflows/luxe-order-tracking"

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const service = req.scope.resolve<LuxeOrderTrackingModuleService>(
    LUXE_ORDER_TRACKING_MODULE,
  )
  const [shipment] = await service.listShipments({ order_id: req.params.id })
  res.json({ shipment: shipment ?? null })
}

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const parsed = shipmentUpdateSchema.safeParse(req.body)
  if (!parsed.success) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      parsed.error.message,
    )
  }

  const { result } = await updateOrderShipmentWorkflow(req.scope).run({
    input: {
      order_id: req.params.id,
      ...parsed.data,
      source: "admin",
    },
  })
  res.status(200).json({ shipment: result.shipment })
}
