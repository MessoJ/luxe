import type {
  MedusaRequest,
  MedusaNextFunction,
  MedusaResponse,
} from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import {
  ITEM_CONDITION_ATTESTATION_NOTE,
  HYGIENE_SEAL_ATTESTATION_NOTE,
  getReturnableQuantity,
  isHygieneSealed,
  isWithinReturnWindow,
} from "../../modules/luxe-returns/policy"
import { LUXE_ORDER_TRACKING_MODULE } from "../../modules/luxe-order-tracking/constants"
import type LuxeOrderTrackingModuleService from "../../modules/luxe-order-tracking/service"

const returnRequestSchema = z.strictObject({
  order_id: z.string().min(1),
  items: z
    .array(
      z.strictObject({
        id: z.string().min(1),
        quantity: z.number().int().positive(),
        reason_id: z.string().min(1).nullish(),
        note: z.string().max(1000).nullish(),
      }),
    )
    .min(1)
    .refine(
      (items) => new Set(items.map((item) => item.id)).size === items.length,
      "Return items must be unique.",
    ),
  receive_now: z.boolean().optional(),
  return_shipping: z.strictObject({
    option_id: z.string().min(1),
    price: z.number().optional(),
  }),
  note: z.string().max(1000).nullish(),
  location_id: z.string().min(1).nullish(),
})

type ReturnRequestInput = z.infer<typeof returnRequestSchema>

type OrderLineItem = {
  id: string
  detail?: {
    fulfilled_quantity?: number | string | null
    return_requested_quantity?: number | string | null
    return_received_quantity?: number | string | null
    return_dismissed_quantity?: number | string | null
  } | null
  product?: { metadata?: unknown } | null
}

function invalidReturn(message: string): MedusaError {
  return new MedusaError(MedusaError.Types.NOT_ALLOWED, message)
}

function readQuantity(value: number | string | null | undefined): number {
  if (value === null || value === undefined) {
    return 0
  }

  const quantity = typeof value === "number" ? value : Number(value)
  if (!Number.isFinite(quantity) || quantity < 0) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "The order contains invalid return quantity data.",
    )
  }
  return quantity
}

function getDeliveredAt(events: unknown): string | null {
  if (typeof events !== "object" || events === null || !("milestones" in events)) {
    return null
  }
  const milestones = events.milestones
  if (!Array.isArray(milestones)) {
    return null
  }

  const deliveredEvents = milestones.filter(
    (event): event is { status: string; occurred_at: string } =>
      typeof event === "object" &&
      event !== null &&
      "status" in event &&
      event.status === "delivered" &&
      "occurred_at" in event &&
      typeof event.occurred_at === "string",
  )

  return deliveredEvents.at(-1)?.occurred_at ?? null
}

export async function validateCustomerReturnRequest<Req extends MedusaRequest>(
  req: Req,
  _res: MedusaResponse,
  next: MedusaNextFunction,
): Promise<void> {
  const parsed = returnRequestSchema.safeParse(req.body)
  if (!parsed.success) {
    next(
      new MedusaError(
        MedusaError.Types.INVALID_DATA,
        parsed.error.message,
      ),
    )
    return
  }

  const input = parsed.data
  if (input.receive_now) {
    next(invalidReturn("Return items must be inspected before they are received."))
    return
  }
  if (input.return_shipping?.price !== undefined) {
    next(invalidReturn("Return shipping prices are set by the store."))
    return
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: orders } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "customer_id",
      "items.id",
      "items.detail.fulfilled_quantity",
      "items.detail.return_requested_quantity",
      "items.detail.return_received_quantity",
      "items.detail.return_dismissed_quantity",
      "items.product.metadata",
    ],
    filters: { id: input.order_id },
  })
  const order = orders[0] as
    | { id: string; customer_id: string | null; items: OrderLineItem[] }
    | undefined

  const authContext = (
    req as Req & {
      auth_context?: { actor_id?: unknown }
    }
  ).auth_context
  const actorId =
    typeof authContext?.actor_id === "string" ? authContext.actor_id : null

  if (!order || !actorId || order.customer_id !== actorId) {
    next(
      new MedusaError(
        MedusaError.Types.UNAUTHORIZED,
        "You are not allowed to request a return for this order.",
      ),
    )
    return
  }

  const tracking = req.scope.resolve<LuxeOrderTrackingModuleService>(
    LUXE_ORDER_TRACKING_MODULE,
  )
  const [shipment] = await tracking.listShipments({ order_id: input.order_id })
  const deliveredAt = getDeliveredAt(shipment?.events)
  if (
    shipment?.status !== "delivered" ||
    !isWithinReturnWindow(deliveredAt, Date.now())
  ) {
    next(
      invalidReturn(
        "Returns can only be requested within 14 days of confirmed delivery.",
      ),
    )
    return
  }

  const orderItems = new Map(order.items.map((item) => [item.id, item]))
  for (const requestedItem of input.items) {
    const item = orderItems.get(requestedItem.id)
    if (!item) {
      next(invalidReturn("A requested item does not belong to this order."))
      return
    }

    const detail = item.detail
    const returnableQuantity = getReturnableQuantity(
      readQuantity(detail?.fulfilled_quantity),
      readQuantity(detail?.return_requested_quantity),
      readQuantity(detail?.return_received_quantity),
      readQuantity(detail?.return_dismissed_quantity),
    )
    if (requestedItem.quantity > returnableQuantity) {
      next(
        invalidReturn(
          "The requested quantity exceeds the quantity available for return.",
        ),
      )
      return
    }

    if (!requestedItem.note?.includes(ITEM_CONDITION_ATTESTATION_NOTE)) {
      next(
        invalidReturn(
          "Confirm that the item is unused and its labels are attached before requesting a return.",
        ),
      )
      return
    }

    if (
      isHygieneSealed(item.product?.metadata) &&
      !requestedItem.note?.includes(HYGIENE_SEAL_ATTESTATION_NOTE)
    ) {
      next(
        invalidReturn(
          "Confirm that the hygiene seal remains intact before requesting this return.",
        ),
      )
      return
    }
  }

  next()
}
