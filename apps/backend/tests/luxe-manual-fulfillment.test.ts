import { describe, expect, it } from "vitest";
import LuxeManualFulfillmentProviderService from "../src/modules/luxe-manual-fulfillment/service";

describe("Luxe manual fulfillment provider", () => {
  it("creates an Admin fulfillment without requiring shipping-option data in the request", async () => {
    const result =
      await LuxeManualFulfillmentProviderService.prototype.createFulfillment(
        {},
        [],
        undefined,
        {},
      );

    expect(result).toEqual({
      data: { status: "accepted", tracking_mode: "manual" },
      labels: [],
    });
  });
});
