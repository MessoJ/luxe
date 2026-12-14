export const LUXE_ORDER_TRACKING_MODULE = "luxeOrderTracking"

export const SHIPMENT_STATUSES = [
  "accepted",
  "packing",
  "dispatched",
  "out_for_delivery",
  "delivered",
] as const

export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number]

export type ShipmentEvent = {
  event_id: string | null
  status: ShipmentStatus
  source: "admin" | "mtaani" | "fargo"
  courier: string | null
  estimated_delivery_at: string | null
  occurred_at: string
}
