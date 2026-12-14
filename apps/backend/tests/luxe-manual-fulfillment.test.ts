import { describe, expect, it } from "vitest";
import type { CalculateShippingOptionPriceDTO } from "@medusajs/framework/types";
import {
  getLuxeShippingOptionData,
  LUXE_SHIPPING_METHODS,
} from "../src/data/luxe-shipping";
import LuxeManualFulfillmentProviderService from "../src/modules/luxe-manual-fulfillment/service";

function createStrictAwilixCradleProxy(): Record<string, unknown> {
  return new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === "resolve") {
          const err = new Error(
            "Could not resolve 'resolve'.\n\nResolution path: resolve",
          );
          err.name = "AwilixResolutionError";
          throw err;
        }
        return undefined;
      },
    },
  );
}

function optionDataFor(code: string) {
  const method = LUXE_SHIPPING_METHODS.find((m) => m.code === code);
  if (!method) {
    throw new Error(`Missing test method ${code}`);
  }
  return getLuxeShippingOptionData(method) as unknown as Record<string, unknown>;
}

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

  it("calculates Greater Nairobi rates without calling container.resolve on the Awilix cradle", async () => {
    const service = new LuxeManualFulfillmentProviderService(
      createStrictAwilixCradleProxy(),
      {},
    );
    const baseContext = {
      shipping_address: {
        country_code: "ke",
        city: "Kasarani",
        province: "ke-30",
      },
      items: [],
      luxe_cart_item_total: 1200,
    } as unknown as CalculateShippingOptionPriceDTO["context"];

    const rider = await service.calculatePrice(
      optionDataFor("greater-nairobi-doorstep"),
      {},
      baseContext,
    );
    const mtaani = await service.calculatePrice(
      optionDataFor("mtaani-metro-agent"),
      {},
      baseContext,
    );

    expect(rider).toEqual({
      calculated_amount: 450,
      is_calculated_price_tax_inclusive: true,
    });
    expect(mtaani).toEqual({
      calculated_amount: 250,
      is_calculated_price_tax_inclusive: true,
    });
  });

  it("uses context.luxe_free_delivery_threshold_kes when provided and falls back to default threshold when absent", async () => {
    const service = new LuxeManualFulfillmentProviderService(
      createStrictAwilixCradleProxy(),
      {},
    );

    const freeUnderCustomThreshold = await service.calculatePrice(
      optionDataFor("greater-nairobi-doorstep"),
      {},
      {
        shipping_address: {
          country_code: "ke",
          city: "Kasarani",
          province: "ke-30",
        },
        items: [],
        luxe_cart_item_total: 4200,
        luxe_free_delivery_threshold_kes: 4000,
      } as unknown as CalculateShippingOptionPriceDTO["context"],
    );

    expect(freeUnderCustomThreshold).toEqual({
      calculated_amount: 0,
      is_calculated_price_tax_inclusive: true,
    });

    const paidUnderDefaultFallback = await service.calculatePrice(
      optionDataFor("mtaani-metro-agent"),
      {},
      {
        shipping_address: {
          country_code: "ke",
          city: "Kasarani",
          province: "ke-30",
        },
        items: [],
        luxe_cart_item_total: 4200,
      } as unknown as CalculateShippingOptionPriceDTO["context"],
    );

    expect(paidUnderDefaultFallback).toEqual({
      calculated_amount: 250,
      is_calculated_price_tax_inclusive: true,
    });
  });
});
