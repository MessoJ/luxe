import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  findSelectedVariant,
  formatVariantSummary,
  getInitialColorSelection,
  getMissingOptionPrompt,
  orderProductOptions,
  updateProductOptionSelection,
} from "../src/lib/hooks/variant-selection.ts"

const BOXER_PRODUCT = {
  id: "prod_boxers",
  options: [
    {
      id: "opt_size",
      title: "Size",
      values: [{ value: "S" }, { value: "M" }, { value: "L" }, { value: "XL" }],
    },
    {
      id: "opt_color",
      title: "Color",
      values: [{ value: "Ivory" }, { value: "Heather Grey" }, { value: "Black" }],
    },
  ],
  variants: [
    {
      id: "var_ivory_s",
      inventory_quantity: 5,
      manage_inventory: true,
      allow_backorder: false,
      options: [
        { option_id: "opt_color", value: "Ivory" },
        { option_id: "opt_size", value: "S" },
      ],
    },
    {
      id: "var_ivory_xl",
      inventory_quantity: 4,
      manage_inventory: true,
      allow_backorder: false,
      options: [
        { option_id: "opt_color", value: "Ivory" },
        { option_id: "opt_size", value: "XL" },
      ],
    },
    {
      id: "var_black_xl",
      inventory_quantity: 3,
      manage_inventory: true,
      allow_backorder: false,
      options: [
        { option_id: "opt_color", value: "Black" },
        { option_id: "opt_size", value: "XL" },
      ],
    },
  ],
}

describe("universal variant selection & option ordering", () => {
  it("always orders Color/Shade first and Band/Cup/Size second regardless of backend order", () => {
    const ordered = orderProductOptions(BOXER_PRODUCT.options)
    assert.deepEqual(
      ordered.map((o) => o.title),
      ["Color", "Size"],
    )

    const braOrdered = orderProductOptions([
      { id: "cup", title: "Cup" },
      { id: "band", title: "Band" },
      { id: "color", title: "Color" },
    ])
    assert.deepEqual(
      braOrdered.map((o) => o.title),
      ["Color", "Band", "Cup"],
    )

    const shadeOrdered = orderProductOptions([
      { id: "sz", title: "Size" },
      { id: "sh", title: "Shade" },
    ])
    assert.deepEqual(
      shadeOrdered.map((o) => o.title),
      ["Shade", "Size"],
    )
  })

  it("pre-selects first in-stock Color on mount so picking XL immediately resolves the active variant and enables CTA", () => {
    const ordered = orderProductOptions(BOXER_PRODUCT.options)
    const initial = getInitialColorSelection(BOXER_PRODUCT)
    assert.deepEqual(initial, { opt_color: "Ivory" })
    assert.equal(getMissingOptionPrompt(ordered, initial), "Select a size")

    // Selecting Size XL immediately resolves var_ivory_xl & summary "Ivory · XL"
    const afterXL = updateProductOptionSelection(
      BOXER_PRODUCT,
      ordered,
      initial,
      "opt_size",
      "XL",
    )
    const variant = findSelectedVariant(BOXER_PRODUCT, ordered, afterXL)
    assert.equal(variant?.id, "var_ivory_xl")
    assert.equal(formatVariantSummary(ordered, afterXL), "Ivory · XL")
    assert.equal(getMissingOptionPrompt(ordered, afterXL, variant), null)

    // Switching Color to Black preserves Size XL cleanly
    const afterBlack = updateProductOptionSelection(
      BOXER_PRODUCT,
      ordered,
      afterXL,
      "opt_color",
      "Black",
    )
    const blackVariant = findSelectedVariant(BOXER_PRODUCT, ordered, afterBlack)
    assert.equal(blackVariant?.id, "var_black_xl")
    assert.equal(formatVariantSummary(ordered, afterBlack), "Black · XL")
  })
})
