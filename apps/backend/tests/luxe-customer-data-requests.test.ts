import { describe, expect, it } from "vitest"
import {
  canTransitionCustomerDataRequest,
  customerDataRequestResolutionSchema,
} from "../src/modules/luxe-customer-data-requests/validation"

describe("customer data deletion request review", () => {
  it("allows only the supported review transitions", () => {
    expect(canTransitionCustomerDataRequest("pending", "in_review")).toBe(true)
    expect(canTransitionCustomerDataRequest("pending", "rejected")).toBe(true)
    expect(canTransitionCustomerDataRequest("in_review", "completed")).toBe(true)
    expect(canTransitionCustomerDataRequest("in_review", "rejected")).toBe(true)
    expect(canTransitionCustomerDataRequest("pending", "completed")).toBe(false)
    expect(canTransitionCustomerDataRequest("completed", "in_review")).toBe(false)
    expect(canTransitionCustomerDataRequest("rejected", "completed")).toBe(false)
  })

  it("requires an explicit staff note for every review action", () => {
    expect(
      customerDataRequestResolutionSchema.safeParse({
        status: "in_review",
        resolution_note: "Assigned to the support team.",
      }).success,
    ).toBe(true)
    expect(
      customerDataRequestResolutionSchema.safeParse({
        status: "completed",
        resolution_note: "  ",
      }).success,
    ).toBe(false)
    expect(
      customerDataRequestResolutionSchema.safeParse({
        status: "pending",
        resolution_note: "A pending request cannot be set by staff.",
      }).success,
    ).toBe(false)
  })
})
