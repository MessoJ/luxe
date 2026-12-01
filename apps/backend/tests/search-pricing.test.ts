import { describe, expect, it } from "vitest"
import { toProductPricing } from "../src/search/helpers/pricing"

describe("toProductPricing", () => {
  it("uses the owner-managed KES compare-at price for sale fields", () => {
    const result = toProductPricing(
      {
        kes: [
          {
            calculated_price: {
              calculated_amount: 1250,
              original_amount: 1250,
            },
          },
        ],
      },
      1500,
    )

    expect(result).toMatchObject({
      min_price_kes: 1250,
      max_price_kes: 1250,
      original_price_kes: 1500,
      on_sale_kes: true,
    })
  })

  it("retains Medusa's original amount when no compare-at price is set", () => {
    const result = toProductPricing({
      kes: [
        {
          calculated_price: {
            calculated_amount: 650,
            original_amount: 650,
          },
        },
      ],
    })

    expect(result).toMatchObject({
      original_price_kes: 650,
      on_sale_kes: false,
    })
  })
})
