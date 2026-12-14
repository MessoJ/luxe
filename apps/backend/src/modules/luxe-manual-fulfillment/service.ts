import type {
  CalculateShippingOptionPriceDTO,
  CalculatedShippingOptionPrice,
  CreateFulfillmentResult,
  CreateShippingOptionDTO,
  FulfillmentDTO,
  FulfillmentItemDTO,
  FulfillmentOption,
  FulfillmentOrderDTO,
  ValidateFulfillmentDataContext,
} from "@medusajs/framework/types";
import {
  AbstractFulfillmentProviderService,
  MedusaError,
} from "@medusajs/framework/utils";
import {
  calculateLuxeShippingPrice,
  getLuxeShippingCartItemTotal,
  LUXE_FREE_SHIPPING_THRESHOLD_KES,
  LuxeShippingOptionDataSchema,
  LUXE_SHIPPING_METHODS,
  resolveLuxeShippingLocation,
} from "../../data/luxe-shipping";

class LuxeManualFulfillmentProviderService extends AbstractFulfillmentProviderService {
  static identifier = "luxe-manual";

  constructor(_container: Record<string, unknown>, _options: Record<string, unknown>) {
    super();
  }

  async getFulfillmentOptions(): Promise<FulfillmentOption[]> {
    return LUXE_SHIPPING_METHODS.map((method) => ({
      id: method.code,
      name: method.name,
    }));
  }

  async canCalculate(option: CreateShippingOptionDTO): Promise<boolean> {
    return LuxeShippingOptionDataSchema.safeParse(option.data).success;
  }

  async validateOption(data: Record<string, unknown>): Promise<boolean> {
    return LuxeShippingOptionDataSchema.safeParse(data).success;
  }

  async calculatePrice(
    optionData: CalculateShippingOptionPriceDTO["optionData"],
    _data: CalculateShippingOptionPriceDTO["data"],
    context: CalculateShippingOptionPriceDTO["context"],
  ): Promise<CalculatedShippingOptionPrice> {
    const method = LuxeShippingOptionDataSchema.safeParse(optionData);
    if (!method.success) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "The shipping option has invalid Luxe rate data.",
      );
    }

    const location = context.shipping_address
      ? resolveLuxeShippingLocation(context.shipping_address)
      : undefined;
    if (!location || location.zoneCode !== method.data.zone_code) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "This shipping option is not available for the selected Kenya delivery area.",
      );
    }

    const cartItemTotal =
      typeof context.luxe_cart_item_total === "number"
        ? context.luxe_cart_item_total
        : getLuxeShippingCartItemTotal(context.items);
    const freeDeliveryThresholdKes =
      typeof context.luxe_free_delivery_threshold_kes === "number" &&
      Number.isFinite(context.luxe_free_delivery_threshold_kes) &&
      context.luxe_free_delivery_threshold_kes > 0
        ? context.luxe_free_delivery_threshold_kes
        : LUXE_FREE_SHIPPING_THRESHOLD_KES;

    return {
      calculated_amount: calculateLuxeShippingPrice(
        method.data,
        cartItemTotal,
        freeDeliveryThresholdKes,
      ),
      is_calculated_price_tax_inclusive: true,
    };
  }

  async validateFulfillmentData(
    optionData: Record<string, unknown>,
    data: Record<string, unknown>,
    context: ValidateFulfillmentDataContext,
  ): Promise<Record<string, unknown>> {
    const method = LuxeShippingOptionDataSchema.safeParse(optionData);
    if (!method.success) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "The selected shipping option has invalid fulfillment data.",
      );
    }

    const address = context.shipping_address;
    if (!address) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "A shipping address is required for delivery.",
      );
    }

    const location = resolveLuxeShippingLocation(address);
    if (!location || location.zoneCode !== method.data.zone_code) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "The selected shipping option does not match the delivery area.",
      );
    }

    if (!address.first_name || !address.last_name || !address.phone) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "A recipient name and phone number are required for delivery.",
      );
    }

    if (method.data.method_kind === "mtaani") {
      const pickupAgent = address.metadata?.pickup_agent;
      if (typeof pickupAgent !== "string" || !pickupAgent.trim()) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          "Choose a Pick-Up Mtaani agent before continuing.",
        );
      }
    }

    if (method.data.method_kind === "fargo") {
      const deliveryDetails = address.metadata?.fargo_town_and_branch;
      if (typeof deliveryDetails !== "string" || !deliveryDetails.trim()) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          "Enter the town and nearest Fargo branch or street address.",
        );
      }
    }

    if (method.data.method_kind === "rider" && !address.address_1?.trim()) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Enter the estate or building name for doorstep delivery.",
      );
    }

    return data;
  }

  async createFulfillment(
    _data: Record<string, unknown>,
    _items: Partial<Omit<FulfillmentItemDTO, "fulfillment">>[],
    _order: Partial<FulfillmentOrderDTO> | undefined,
    _fulfillment: Partial<
      Omit<FulfillmentDTO, "provider_id" | "data" | "items">
    >,
  ): Promise<CreateFulfillmentResult> {
    return {
      data: {
        status: "accepted",
        tracking_mode: "manual",
      },
      labels: [],
    };
  }
}

export default LuxeManualFulfillmentProviderService;
