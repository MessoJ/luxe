import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { validateCustomerReturnRequest } from "../src/api/middlewares/validate-customer-return"
import { LUXE_ORDER_TRACKING_MODULE } from "../src/modules/luxe-order-tracking/constants"
import {
  HYGIENE_SEAL_ATTESTATION_NOTE,
  ITEM_CONDITION_ATTESTATION_NOTE,
} from "../src/modules/luxe-returns/policy"

const deliveredAt = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
const order = {
  id: "order_1",
  customer_id: "cus_1",
  items: [
    {
      id: "item_1",
      detail: {
        fulfilled_quantity: 2,
        delivered_quantity: 2,
        return_requested_quantity: 0,
        return_received_quantity: 0,
        return_dismissed_quantity: 0,
      },
      product: { metadata: { hygiene_sealed: true } },
    },
  ],
}

function createRequest(
  body: Record<string, unknown>,
  options: { customerId?: string; orderData?: typeof order } = {},
) {
  const query = {
    graph: vi.fn().mockResolvedValue({
      data: options.orderData ? [options.orderData] : [order],
    }),
  }
  const tracking = {
    listShipments: vi.fn().mockResolvedValue([
      {
        status: "delivered",
        events: {
          milestones: [
            { status: "delivered", occurred_at: deliveredAt },
          ],
        },
      },
    ]),
  }
  const services: Record<string, unknown> = {
    [ContainerRegistrationKeys.QUERY]: query,
    [LUXE_ORDER_TRACKING_MODULE]: tracking,
  }
  const req = {
    body,
    auth_context: { actor_id: options.customerId ?? "cus_1" },
    scope: {
      resolve: (key: string) => services[key],
    },
  } as unknown as MedusaRequest

  return { req, query, tracking }
}

const validBody = {
  order_id: "order_1",
  items: [
    {
      id: "item_1",
      quantity: 1,
      note: `${ITEM_CONDITION_ATTESTATION_NOTE} ${HYGIENE_SEAL_ATTESTATION_NOTE}`,
    },
  ],
  return_shipping: { option_id: "return_option_1" },
}

describe("customer return request middleware", () => {
  let next: MedusaNextFunction
  let nextCalls: unknown[]

  beforeEach(() => {
    nextCalls = []
    next = (error?: unknown) => {
      nextCalls.push(error)
    }
  })

  it.each([
    ["receive_now", { ...validBody, receive_now: true }],
    [
      "customer-set shipping price",
      { ...validBody, return_shipping: { option_id: "return_option_1", price: 0 } },
    ],
  ])("rejects %s before invoking return creation", async (_label, body) => {
    const { req, query } = createRequest(body)
    await validateCustomerReturnRequest(
      req,
      {} as MedusaResponse,
      next,
    )

    expect(nextCalls[0]).toBeInstanceOf(MedusaError)
    expect(query.graph).not.toHaveBeenCalled()
  })

  it("rejects a request when the authenticated customer does not own the order", async () => {
    const { req, tracking } = createRequest(validBody, { customerId: "cus_other" })
    await validateCustomerReturnRequest(req, {} as MedusaResponse, next)

    expect(nextCalls[0]).toBeInstanceOf(MedusaError)
    expect(tracking.listShipments).not.toHaveBeenCalled()
  })

  it.each([
    ["quantity above returnable inventory", { ...validBody, items: [{ ...validBody.items[0], quantity: 3 }] }],
    ["missing hygiene-seal attestation", { ...validBody, items: [{ id: "item_1", quantity: 1 }] }],
  ])("rejects %s", async (_label, body) => {
    const { req } = createRequest(body)
    await validateCustomerReturnRequest(req, {} as MedusaResponse, next)

    expect(nextCalls[0]).toBeInstanceOf(MedusaError)
  })

  it("allows an eligible owned request with customer attestations", async () => {
    const { req, tracking } = createRequest(validBody)
    await validateCustomerReturnRequest(req, {} as MedusaResponse, next)

    expect(nextCalls).toHaveLength(1)
    expect(nextCalls[0]).toBeUndefined()
    expect(tracking.listShipments).toHaveBeenCalledOnce()
  })
})
