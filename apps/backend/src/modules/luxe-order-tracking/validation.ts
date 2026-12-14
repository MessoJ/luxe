import { z } from "@medusajs/framework/zod"
import { SHIPMENT_STATUSES } from "./constants"

export const shipmentUpdateSchema = z.strictObject({
  status: z.enum(SHIPMENT_STATUSES),
  courier: z.string().trim().min(1).max(120).nullable().optional(),
  estimated_delivery_at: z.iso.datetime().nullable().optional(),
})

export const courierWebhookSchema = z.strictObject({
  order_id: z.string().min(1),
  event_id: z.string().trim().min(1).max(180),
  status: z.enum(SHIPMENT_STATUSES),
  courier: z.string().trim().min(1).max(120).nullable().optional(),
  estimated_delivery_at: z.iso.datetime().nullable().optional(),
})

export type ShipmentUpdate = z.infer<typeof shipmentUpdateSchema>
export type CourierWebhook = z.infer<typeof courierWebhookSchema>
