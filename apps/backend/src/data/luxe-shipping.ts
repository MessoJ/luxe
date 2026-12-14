import { z } from "@medusajs/framework/zod"
import { MedusaError } from "@medusajs/framework/utils"
import type { CartLineItemDTO } from "@medusajs/framework/types"
import { DEFAULT_STOREFRONT_SETTINGS } from "./luxe-storefront-settings"

export const LUXE_FREE_SHIPPING_THRESHOLD_KES =
  DEFAULT_STOREFRONT_SETTINGS.free_delivery_threshold.amount

export const LUXE_SHIPPING_ZONES = [
  { code: "KE-NBO-CENTRAL", name: "Nairobi Central" },
  { code: "KE-NBO-METRO", name: "Greater Nairobi" },
  { code: "KE-UPCOUNTRY-MAJOR", name: "Upcountry Major Towns" },
  { code: "KE-UPCOUNTRY-OTHER", name: "Other Upcountry Towns" },
] as const

export type LuxeShippingZoneCode =
  (typeof LUXE_SHIPPING_ZONES)[number]["code"]

type LuxeShippingLocationInput = {
  city: string
  label: string
  county: string
  provinceCode: string
  zoneCode: LuxeShippingZoneCode
}

const namedLocations: LuxeShippingLocationInput[] = [
  ...[
    "CBD",
    "Westlands",
    "Kilimani",
    "Kileleshwa",
    "Lavington",
    "Parklands",
    "Upper Hill",
    "Hurlingham",
    "South B",
    "South C",
    "Ngara",
    "Pangani",
  ].map((area) => ({
    city: area,
    label: `Nairobi Central - ${area}`,
    county: "Nairobi City",
    provinceCode: "ke-30",
    zoneCode: "KE-NBO-CENTRAL" as const,
  })),
  ...[
    { city: "Kasarani", county: "Nairobi City", provinceCode: "ke-30" },
    { city: "Roysambu", county: "Nairobi City", provinceCode: "ke-30" },
    { city: "Ruaka", county: "Kiambu", provinceCode: "ke-13" },
    { city: "Kiambu", county: "Kiambu", provinceCode: "ke-13" },
    { city: "Karen", county: "Nairobi City", provinceCode: "ke-30" },
    { city: "Ngong", county: "Kajiado", provinceCode: "ke-10" },
    { city: "Rongai", county: "Kajiado", provinceCode: "ke-10" },
    { city: "Syokimau", county: "Machakos", provinceCode: "ke-22" },
    { city: "Mlolongo", county: "Machakos", provinceCode: "ke-22" },
    { city: "Kitengela", county: "Kajiado", provinceCode: "ke-10" },
    { city: "Ruiru", county: "Kiambu", provinceCode: "ke-13" },
    { city: "Juja", county: "Kiambu", provinceCode: "ke-13" },
    { city: "Kikuyu", county: "Kiambu", provinceCode: "ke-13" },
    { city: "Thika", county: "Kiambu", provinceCode: "ke-13" },
    { city: "Embakasi", county: "Nairobi City", provinceCode: "ke-30" },
    { city: "Kayole", county: "Nairobi City", provinceCode: "ke-30" },
    { city: "Eastleigh", county: "Nairobi City", provinceCode: "ke-30" },
    { city: "Langata", county: "Nairobi City", provinceCode: "ke-30" },
    { city: "Githurai", county: "Nairobi City", provinceCode: "ke-30" },
  ].map((location) => ({
    ...location,
    label: `Greater Nairobi - ${location.city}`,
    zoneCode: "KE-NBO-METRO" as const,
  })),
  ...[
    { city: "Mombasa", county: "Mombasa", provinceCode: "ke-28" },
    { city: "Kisumu", county: "Kisumu", provinceCode: "ke-17" },
    { city: "Nakuru", county: "Nakuru", provinceCode: "ke-31" },
    { city: "Eldoret", county: "Uasin Gishu", provinceCode: "ke-44" },
    { city: "Naivasha", county: "Nakuru", provinceCode: "ke-31" },
    { city: "Nyeri", county: "Nyeri", provinceCode: "ke-36" },
    { city: "Nanyuki", county: "Laikipia", provinceCode: "ke-20" },
    { city: "Machakos", county: "Machakos", provinceCode: "ke-22" },
    { city: "Meru", county: "Meru", provinceCode: "ke-26" },
    { city: "Kakamega", county: "Kakamega", provinceCode: "ke-11" },
    { city: "Kisii", county: "Kisii", provinceCode: "ke-16" },
    { city: "Malindi", county: "Kilifi", provinceCode: "ke-14" },
  ].map((location) => ({
    ...location,
    label: `Upcountry Major - ${location.city}`,
    zoneCode: "KE-UPCOUNTRY-MAJOR" as const,
  })),
  {
    city: "Lodwar",
    label: "Other Upcountry - Lodwar",
    county: "Turkana",
    provinceCode: "ke-43",
    zoneCode: "KE-UPCOUNTRY-OTHER",
  },
]

const kenyanCounties = [
  ["Baringo", "ke-01"],
  ["Bomet", "ke-02"],
  ["Bungoma", "ke-03"],
  ["Busia", "ke-04"],
  ["Elgeyo-Marakwet", "ke-05"],
  ["Embu", "ke-06"],
  ["Garissa", "ke-07"],
  ["Homa Bay", "ke-08"],
  ["Isiolo", "ke-09"],
  ["Kajiado", "ke-10"],
  ["Kakamega", "ke-11"],
  ["Kericho", "ke-12"],
  ["Kiambu", "ke-13"],
  ["Kilifi", "ke-14"],
  ["Kirinyaga", "ke-15"],
  ["Kisii", "ke-16"],
  ["Kisumu", "ke-17"],
  ["Kitui", "ke-18"],
  ["Kwale", "ke-19"],
  ["Laikipia", "ke-20"],
  ["Lamu", "ke-21"],
  ["Machakos", "ke-22"],
  ["Makueni", "ke-23"],
  ["Mandera", "ke-24"],
  ["Marsabit", "ke-25"],
  ["Meru", "ke-26"],
  ["Migori", "ke-27"],
  ["Mombasa", "ke-28"],
  ["Murang'a", "ke-29"],
  ["Nairobi City", "ke-30"],
  ["Nakuru", "ke-31"],
  ["Nandi", "ke-32"],
  ["Narok", "ke-33"],
  ["Nyamira", "ke-34"],
  ["Nyandarua", "ke-35"],
  ["Nyeri", "ke-36"],
  ["Samburu", "ke-37"],
  ["Siaya", "ke-38"],
  ["Taita-Taveta", "ke-39"],
  ["Tana River", "ke-40"],
  ["Tharaka-Nithi", "ke-41"],
  ["Trans Nzoia", "ke-42"],
  ["Turkana", "ke-43"],
  ["Uasin Gishu", "ke-44"],
  ["Vihiga", "ke-45"],
  ["Wajir", "ke-46"],
  ["West Pokot", "ke-47"],
] as const

export const LUXE_SHIPPING_LOCATIONS: LuxeShippingLocationInput[] = [
  ...namedLocations,
  ...kenyanCounties.map(([county, provinceCode]) => ({
    city: `Other town - ${county}`,
    label: `Other town - ${county} County`,
    county,
    provinceCode,
    zoneCode:
      county === "Nairobi City"
        ? ("KE-NBO-METRO" as const)
        : ("KE-UPCOUNTRY-OTHER" as const),
  })),
]

export type LuxeShippingLocation = (typeof LUXE_SHIPPING_LOCATIONS)[number]

export const LUXE_SHIPPING_METHODS = [
  {
    code: "nairobi-doorstep-standard",
    name: "Nairobi Doorstep Rider (Standard)",
    zoneCode: "KE-NBO-CENTRAL",
    kind: "rider",
    amountKes: 300,
    freeShippingEligible: true,
    cutoff: "14:00 EAT",
    deliveryEstimate: "Same day (2-5 hrs) or next business day",
  },
  {
    code: "nairobi-express-rider",
    name: "Nairobi Express Rider (Rush)",
    zoneCode: "KE-NBO-CENTRAL",
    kind: "rider",
    amountKes: 550,
    freeShippingEligible: false,
    cutoff: "Monday-Saturday 09:00-16:00 EAT",
    deliveryEstimate: "1-2 hours after dispatch; 30-60 minutes handling",
  },
  {
    code: "mtaani-agent-collection",
    name: "Pick-Up Mtaani (Agent Collection)",
    zoneCode: "KE-NBO-CENTRAL",
    kind: "mtaani",
    amountKes: 150,
    freeShippingEligible: true,
    cutoff: "13:30 EAT",
    deliveryEstimate: "Same day or next business day",
  },
  {
    code: "greater-nairobi-doorstep",
    name: "Greater Nairobi Doorstep Rider",
    zoneCode: "KE-NBO-METRO",
    kind: "rider",
    amountKes: 450,
    freeShippingEligible: true,
    cutoff: "13:00 EAT",
    deliveryEstimate: "Same day or next business day",
  },
  {
    code: "mtaani-metro-agent",
    name: "Pick-Up Mtaani (Metro Agent)",
    zoneCode: "KE-NBO-METRO",
    kind: "mtaani",
    amountKes: 250,
    freeShippingEligible: true,
    cutoff: "Same-day handling",
    deliveryEstimate: "24-48 hours",
  },
  {
    code: "fargo-overnight-branch",
    name: "Fargo Courier (Overnight / Branch)",
    zoneCode: "KE-UPCOUNTRY-MAJOR",
    kind: "fargo",
    amountKes: 500,
    freeShippingEligible: true,
    cutoff: "Handling within 1 business day",
    deliveryEstimate: "1-2 business days",
  },
  {
    code: "fargo-standard-upcountry",
    name: "Fargo Courier (Standard Upcountry)",
    zoneCode: "KE-UPCOUNTRY-OTHER",
    kind: "fargo",
    amountKes: 700,
    freeShippingEligible: false,
    cutoff: "Handling within 1 business day",
    deliveryEstimate: "2-3 business days",
  },
] as const

export type LuxeShippingMethod = (typeof LUXE_SHIPPING_METHODS)[number]

export const LuxeShippingOptionDataSchema = z.object({
  zone_code: z.enum(LUXE_SHIPPING_ZONES.map((zone) => zone.code)),
  method_code: z.string().min(1),
  method_kind: z.enum(["rider", "mtaani", "fargo"]),
  base_amount_kes: z.number().int().nonnegative(),
  free_shipping_eligible: z.boolean(),
  cutoff: z.string().min(1),
  delivery_estimate: z.string().min(1),
})

export type LuxeShippingOptionData = z.infer<
  typeof LuxeShippingOptionDataSchema
>

export function getLuxeShippingOptionData(
  method: LuxeShippingMethod
): LuxeShippingOptionData {
  return {
    zone_code: method.zoneCode,
    method_code: method.code,
    method_kind: method.kind,
    base_amount_kes: method.amountKes,
    free_shipping_eligible: method.freeShippingEligible,
    cutoff: method.cutoff,
    delivery_estimate: method.deliveryEstimate,
  }
}

export function resolveLuxeShippingLocation(address: {
  country_code?: string | null
  city?: string | null
  province?: string | null
}) {
  if (address.country_code?.toLowerCase() !== "ke") {
    return undefined
  }

  const city = address.city?.trim().toLowerCase()
  const province = address.province?.trim().toLowerCase()

  return LUXE_SHIPPING_LOCATIONS.find(
    (location) =>
      location.city.toLowerCase() === city &&
      location.provinceCode === province
  )
}

export function calculateLuxeShippingPrice(
  method: LuxeShippingOptionData,
  discountedTaxInclusiveSubtotal: number,
  freeDeliveryThresholdKes: number,
) {
  if (
    !Number.isFinite(discountedTaxInclusiveSubtotal) ||
    discountedTaxInclusiveSubtotal < 0 ||
    !Number.isFinite(freeDeliveryThresholdKes) ||
    freeDeliveryThresholdKes <= 0
  ) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "The cart subtotal and free-delivery threshold must be valid amounts."
    )
  }

  return method.free_shipping_eligible &&
    discountedTaxInclusiveSubtotal >= freeDeliveryThresholdKes
    ? 0
    : method.base_amount_kes
}

export function getLuxeShippingCartItemTotal(
  items: Pick<CartLineItemDTO, "item_total">[]
) {
  const itemTotals = items.map((item) => Number(item.item_total))

  if (
    itemTotals.some(
      (itemTotal) => !Number.isFinite(itemTotal) || itemTotal < 0
    )
  ) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "The cart's discounted tax-inclusive item total is invalid."
    )
  }

  const total = itemTotals.reduce((sum, itemTotal) => sum + itemTotal, 0)
  if (!Number.isFinite(total)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "The cart's discounted tax-inclusive item total is invalid."
    )
  }

  return total
}
