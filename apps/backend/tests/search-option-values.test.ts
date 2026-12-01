import { describe, expect, it } from "vitest"
import {
  toVariantColorValues,
  toVariantSizeValues,
} from "../src/search/helpers/option-values"

describe("variant search facets", () => {
  it("indexes existing bra band/cup combinations instead of independent options", () => {
    const variants = [
      {
        options: [
          { option: { title: "Band" }, value: "34" },
          { option: { title: "Cup" }, value: "C" },
          { option: { title: "Color" }, value: "Black" },
        ],
      },
      {
        options: [
          { option: { title: "Band" }, value: "36" },
          { option: { title: "Cup" }, value: "D" },
          { option: { title: "Color" }, value: "Black" },
        ],
      },
    ]

    expect(toVariantSizeValues(variants)).toEqual(["34C", "36D"])
    expect(toVariantColorValues(variants)).toEqual(["Black"])
  })

  it("indexes apparel sizes and deduplicates repeated variant values", () => {
    const variants = [
      { options: [{ option: { title: "Size" }, value: "M" }] },
      { options: [{ option: { title: "Size" }, value: "M" }] },
      { options: [{ option: { title: "Size" }, value: "L" }] },
    ]

    expect(toVariantSizeValues(variants)).toEqual(["M", "L"])
    expect(toVariantColorValues(variants)).toEqual([])
  })
})
