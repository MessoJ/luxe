import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { beforeEach, describe, expect, it, vi } from "vitest"

const sendOrderEmail = vi.hoisted(() => vi.fn())

vi.mock("../src/lib/luxe-lifecycle-email", () => ({
  sendLuxeOrderEmail: sendOrderEmail,
}))

import { sendPaymentUpdatedEmail } from "../src/subscribers/luxe-payment-updated-email"

describe("payment lifecycle email subscriber", () => {
  beforeEach(() => {
    sendOrderEmail.mockReset()
  })

  it.each([
    ["payment.captured", "confirmed"],
    ["payment.refunded", "refunded"],
  ] as const)("sends the discreet %s update for linked orders", async (event, status) => {
    const graph = vi.fn().mockResolvedValue({
      data: [
        {
          id: "pay_1",
          payment_collection: {
            order: { id: "order_1" },
          },
        },
      ],
    })
    const container = {
      resolve: (key: string) =>
        key === ContainerRegistrationKeys.QUERY ? { graph } : undefined,
    } as unknown as MedusaContainer

    await sendPaymentUpdatedEmail(event, "pay_1", container)

    expect(graph).toHaveBeenCalledWith({
      entity: "payment",
      fields: ["id", "payment_collection.id", "payment_collection.order.id"],
      filters: { id: "pay_1" },
    })
    expect(sendOrderEmail).toHaveBeenNthCalledWith(
      1,
      container,
      "order_1",
      "payment-update",
      { payment_status: status },
    )
    expect(sendOrderEmail).toHaveBeenCalledTimes(1)
  })
})
