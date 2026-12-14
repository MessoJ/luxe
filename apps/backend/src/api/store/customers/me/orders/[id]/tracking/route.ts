import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import { LUXE_ORDER_TRACKING_MODULE } from "../../../../../../../modules/luxe-order-tracking/constants"
import type LuxeOrderTrackingModuleService from "../../../../../../../modules/luxe-order-tracking/service"

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: orders } = await query.graph({
    entity: "order",
    fields: ["id", "customer_id"],
    filters: { id: req.params.id },
  })
  const order = orders[0]

  if (!order || order.customer_id !== req.auth_context.actor_id) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "The order could not be found.",
    )
  }

  const service = req.scope.resolve<LuxeOrderTrackingModuleService>(
    LUXE_ORDER_TRACKING_MODULE,
  )
  const [shipment] = await service.listShipments({ order_id: req.params.id })
  res.json({ shipment: shipment ?? null })
}
