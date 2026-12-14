import { describe, expect, it } from "vitest"
import { allocateBundlePrice } from "../src/modules/luxe-looks/price-allocation"
import {
  lookInputSchema,
  lookUpdateSchema,
} from "../src/modules/luxe-looks/validation"

const lookInput = {
  look_number: "Look 01",
  title: "Test look",
  handle: "test-look",
  bundle_price_kes: 3000,
  items: [
    { product_id: "prod_bra", label: "Bra", position: 1 },
    { product_id: "prod_brief", label: "Brief", position: 2 },
  ],
}

describe("Looks bundle validation and pricing", () => {
  it("does not apply create defaults to partial updates", () => {
    expect(
      lookUpdateSchema.parse({ hero_image_url: "https://example.test/look.webp" }),
    ).toEqual({ hero_image_url: "https://example.test/look.webp" })
  })

  it("accepts two or three positioned pieces and allows future look numbers", () => {
    expect(lookInputSchema.safeParse(lookInput).success).toBe(true)
    expect(
      lookInputSchema.safeParse({
        ...lookInput,
        look_number: "Look 04",
      }).success,
    ).toBe(true)
    expect(
      lookInputSchema.safeParse({
        ...lookInput,
        look_number: "Look 4",
      }).success,
    ).toBe(false)
    expect(
      lookInputSchema.safeParse({
        ...lookInput,
        items: [
          ...lookInput.items,
          { product_id: "prod_extra", label: "Extra", position: 2 },
        ],
      }).success,
    ).toBe(false)
  })

  it("allocates a fixed KES bundle total across component SKUs deterministically", () => {
    const prices = allocateBundlePrice(3001, [
      { id: "piece-bra", quantity: 1, unitPrice: 2200 },
      { id: "piece-brief", quantity: 1, unitPrice: 650 },
      { id: "piece-gstring", quantity: 1, unitPrice: 700 },
    ])

    expect(prices).toEqual([1860, 549, 592])
    expect(prices.reduce((total, price) => total + price, 0)).toBe(3001)
  })

  it("rejects bundle pricing when components have no retail value", () => {
    expect(() =>
      allocateBundlePrice(1000, [
        { id: "piece-one", quantity: 1, unitPrice: 0 },
        { id: "piece-two", quantity: 1, unitPrice: 0 },
      ]),
    ).toThrow("Bundle components must have a positive combined retail price.")
  })
})
