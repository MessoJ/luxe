"use client"

import {
  clearPurchaseEventId,
  syncCartAttribution,
  trackMarketingEvent,
  type MarketingEventName,
  type MarketingItemPayload,
} from "@lib/marketing/tracker"
import { useEffect, useRef } from "react"

export default function MarketingEventTrigger({
  name,
  eventId,
  valueKes,
  currency = "KES",
  items,
  cartId,
}: {
  name: MarketingEventName
  eventId?: string
  valueKes: number
  currency?: string
  items: MarketingItemPayload[]
  cartId?: string
}) {
  const firedRef = useRef(false)

  useEffect(() => {
    if (firedRef.current) return
    firedRef.current = true

    if (cartId) {
      void syncCartAttribution(cartId)
    }

    trackMarketingEvent({
      name,
      event_id: eventId,
      value_kes: valueKes,
      currency,
      items,
    })

    if (name === "Purchase") {
      clearPurchaseEventId()
    }
  }, [cartId, currency, eventId, items, name, valueKes])

  return null
}
