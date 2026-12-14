import { createHmac } from "node:crypto"
import { describe, expect, it } from "vitest"
import {
  courierWebhookSchema,
  shipmentUpdateSchema,
} from "../src/modules/luxe-order-tracking/validation"
import {
  hasShipmentEventId,
  isValidShipmentTransition,
} from "../src/modules/luxe-order-tracking/transitions"
import { verifyCourierWebhookSignature } from "../src/modules/luxe-order-tracking/webhook"

describe("shipment transitions", () => {
  it("allows the initial and next sequential stages, including metadata updates", () => {
    expect(isValidShipmentTransition(null, "accepted")).toBe(true)
    expect(isValidShipmentTransition("accepted", "packing")).toBe(true)
    expect(isValidShipmentTransition("packing", "packing")).toBe(true)
  })

  it("rejects skipped, reversed, or unknown prior stages", () => {
    expect(isValidShipmentTransition(null, "dispatched")).toBe(false)
    expect(isValidShipmentTransition("accepted", "dispatched")).toBe(false)
    expect(isValidShipmentTransition("dispatched", "packing")).toBe(false)
    expect(isValidShipmentTransition("unknown", "accepted")).toBe(false)
  })

  it("recognizes duplicate courier event IDs", () => {
    expect(
      hasShipmentEventId(
        [
          {
            event_id: "evt-1",
            status: "accepted",
            source: "mtaani",
            courier: null,
            estimated_delivery_at: null,
            occurred_at: "2026-01-01T00:00:00.000Z",
          },
        ],
        "evt-1",
      ),
    ).toBe(true)
  })
})

describe("courier webhook contract", () => {
  const secret = "local-test-secret"
  const rawBody = Buffer.from('{"event_id":"evt-1"}')

  it("accepts a matching SHA-256 signature and rejects a different secret", () => {
    const signature = createHmac("sha256", secret)
      .update(rawBody)
      .digest("hex")

    expect(
      verifyCourierWebhookSignature(rawBody, `sha256=${signature}`, secret),
    ).toBe(true)
    expect(
      verifyCourierWebhookSignature(
        rawBody,
        signature,
        "different-test-secret",
      ),
    ).toBe(false)
  })

  it("rejects malformed signatures", () => {
    expect(
      verifyCourierWebhookSignature(rawBody, "not-a-signature", secret),
    ).toBe(false)
  })

  it("requires event IDs and known shipment statuses", () => {
    expect(
      courierWebhookSchema.safeParse({
        order_id: "order_test",
        event_id: "evt-1",
        status: "accepted",
      }).success,
    ).toBe(true)
    expect(
      courierWebhookSchema.safeParse({
        order_id: "order_test",
        status: "accepted",
      }).success,
    ).toBe(false)
    expect(
      shipmentUpdateSchema.safeParse({ status: "in_transit" }).success,
    ).toBe(false)
  })
})
