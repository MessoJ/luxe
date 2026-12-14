import { describe, expect, it } from "vitest"
import {
  calculateLuxeShippingPrice,
  getLuxeShippingCartItemTotal,
  getLuxeShippingOptionData,
  LUXE_FREE_SHIPPING_THRESHOLD_KES,
  LUXE_SHIPPING_LOCATIONS,
  LUXE_SHIPPING_METHODS,
  resolveLuxeShippingLocation,
} from "../src/data/luxe-shipping"

const locationFor = (city: string) => {
  const location = LUXE_SHIPPING_LOCATIONS.find(
    (candidate) => candidate.city === city
  )
  if (!location) {
    throw new Error(`Missing test location "${city}"`)
  }
  return location
}

const optionsFor = (city: string) => {
  const location = locationFor(city)
  return LUXE_SHIPPING_METHODS.filter(
    (method) => method.zoneCode === location.zoneCode
  )
}

const priceFor = (
  code: string,
  subtotal: number,
  threshold = LUXE_FREE_SHIPPING_THRESHOLD_KES
) => {
  const method = LUXE_SHIPPING_METHODS.find(
    (candidate) => candidate.code === code
  )
  if (!method) {
    throw new Error(`Missing test shipping method "${code}"`)
  }
  return calculateLuxeShippingPrice(
    getLuxeShippingOptionData(method),
    subtotal,
    threshold,
  )
}

describe("Luxe Kenya shipping configuration", () => {
  it("uses discounted tax-inclusive item totals when shipping is added to a cart", () => {
    const itemTotal = getLuxeShippingCartItemTotal([
      { item_total: 4_800 },
      { item_total: "400" },
    ])

    expect(itemTotal).toBe(5_200)
    expect(priceFor("nairobi-doorstep-standard", itemTotal)).toBe(0)
  })

  it("rejects invalid cart item totals for shipping calculations", () => {
    expect(() =>
      getLuxeShippingCartItemTotal([{ item_total: "invalid" }])
    ).toThrow("The cart's discounted tax-inclusive item total is invalid.")
  })

  it("offers Nairobi methods at the approved rates below the free-shipping threshold", () => {
    const options = optionsFor("Kilimani")
    expect(options.map((method) => method.amountKes)).toEqual([300, 550, 150])
    expect(options.map((method) => priceFor(method.code, 3000))).toEqual([
      300, 550, 150,
    ])
  })

  it("waives eligible Nairobi rates at KES 5,000 but keeps Rush at full price", () => {
    expect(LUXE_FREE_SHIPPING_THRESHOLD_KES).toBe(5000)
    expect(
      optionsFor("Kilimani").map((method) =>
        priceFor(method.code, 5200)
      )
    ).toEqual([0, 550, 0])
  })

  it("uses the current settings threshold for eligible methods", () => {
    expect(priceFor("nairobi-doorstep-standard", 4_500, 4_000)).toBe(0)
    expect(priceFor("nairobi-doorstep-standard", 3_900, 4_000)).toBe(300)
    expect(priceFor("nairobi-express-rider", 4_500, 4_000)).toBe(550)
  })

  it("offers only Greater Nairobi rates for Thika", () => {
    expect(optionsFor("Thika").map((method) => method.amountKes)).toEqual([
      450, 250,
    ])
    expect(
      optionsFor("Thika").map((method) =>
        priceFor(method.code, 3000)
      )
    ).toEqual([450, 250])
  })

  it("makes eligible upcountry-major delivery free at KES 5,200", () => {
    const options = optionsFor("Kisumu")
    expect(options.map((method) => method.code)).toEqual([
      "fargo-overnight-branch",
    ])
    expect(priceFor(options[0].code, 5200)).toBe(0)
  })

  it("keeps other-upcountry shipping at full price above the threshold", () => {
    const options = optionsFor("Other town - Turkana")
    expect(options.map((method) => method.code)).toEqual([
      "fargo-standard-upcountry",
    ])
    expect(priceFor(options[0].code, 5200)).toBe(700)
  })

  it("does not expose upcountry methods for Nairobi addresses", () => {
    const location = resolveLuxeShippingLocation({
      country_code: "ke",
      city: "Kilimani",
      province: "ke-30",
    })
    expect(location?.zoneCode).toBe("KE-NBO-CENTRAL")
    expect(
      LUXE_SHIPPING_METHODS.filter((method) =>
        ["fargo-overnight-branch", "fargo-standard-upcountry"].includes(
          method.code
        )
      ).filter((method) => method.zoneCode === location?.zoneCode)
    ).toEqual([])
  })

  it("maps the pending Nairobi neighborhoods to Greater Nairobi and Lodwar upcountry", () => {
    for (const city of [
      "Embakasi",
      "Kayole",
      "Eastleigh",
      "Langata",
      "Githurai",
    ]) {
      expect(
        resolveLuxeShippingLocation({
          country_code: "ke",
          city,
          province: "ke-30",
        })?.zoneCode
      ).toBe("KE-NBO-METRO")
    }

    expect(
      resolveLuxeShippingLocation({
        country_code: "ke",
        city: "Lodwar",
        province: "ke-43",
      })?.zoneCode
    ).toBe("KE-UPCOUNTRY-OTHER")
    expect(
      resolveLuxeShippingLocation({
        country_code: "ke",
        city: "Other town - Nairobi City",
        province: "ke-30",
      })?.zoneCode
    ).toBe("KE-NBO-METRO")
  })

  it("uses explicit, unique town and county selections without a country fallback", () => {
    const locationKeys = LUXE_SHIPPING_LOCATIONS.map(
      (location) => `${location.provinceCode}:${location.city}`
    )
    expect(new Set(locationKeys).size).toBe(locationKeys.length)
    expect(
      LUXE_SHIPPING_LOCATIONS.filter(
        (location) => location.zoneCode === "KE-UPCOUNTRY-OTHER"
      )
    ).toHaveLength(47)
    expect(
      resolveLuxeShippingLocation({
        country_code: "ke",
        city: "An unlisted town",
        province: "ke-30",
      })
    ).toBeUndefined()
  })
})
