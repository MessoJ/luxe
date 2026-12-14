import { SHIPMENT_STATUSES, type ShipmentEvent, type ShipmentStatus } from "./constants"

export function isValidShipmentTransition(
  currentStatus: string | null,
  nextStatus: ShipmentStatus,
): boolean {
  const currentIndex = SHIPMENT_STATUSES.findIndex(
    (status) => status === currentStatus,
  )
  const nextIndex = SHIPMENT_STATUSES.indexOf(nextStatus)

  if (currentStatus === null) {
    return nextIndex === 0
  }

  return (
    currentIndex >= 0 &&
    nextIndex >= currentIndex &&
    nextIndex <= currentIndex + 1
  )
}

export function hasShipmentEventId(
  events: readonly ShipmentEvent[],
  eventId: string,
): boolean {
  return events.some((event) => event.event_id === eventId)
}
