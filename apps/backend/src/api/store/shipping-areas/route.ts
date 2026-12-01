import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  LUXE_SHIPPING_LOCATIONS,
  LUXE_SHIPPING_ZONES,
} from "../../../data/luxe-shipping"

export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  res.json({
    shipping_areas: LUXE_SHIPPING_LOCATIONS,
    shipping_zones: LUXE_SHIPPING_ZONES,
  })
}
