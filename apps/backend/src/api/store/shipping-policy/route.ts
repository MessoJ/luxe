import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  LUXE_SHIPPING_METHODS,
} from "../../../data/luxe-shipping"
import { getLuxeStorefrontSettings } from "../../../lib/storefront-settings"

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const settings = await getLuxeStorefrontSettings(req.scope)
  res.json({
    free_standard_delivery_threshold_kes:
      settings.free_delivery_threshold.amount,
    methods: LUXE_SHIPPING_METHODS.map((method) => ({
      code: method.code,
      name: method.name,
      free_shipping_eligible: method.freeShippingEligible,
      cutoff: method.cutoff,
      delivery_estimate: method.deliveryEstimate,
    })),
  })
}
