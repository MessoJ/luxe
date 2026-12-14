import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { getAvailableOptionValues } from "../src/lib/util/inventory.ts"

const variant = (
  id: string,
  color: string,
  band: string,
  cup: string,
  inventoryQuantity: number
) => ({
  id,
  manage_inventory: true,
  allow_backorder: false,
  inventory_quantity: inventoryQuantity,
  options: [
    { option_id: "color", value: color },
    { option_id: "band", value: band },
    { option_id: "cup", value: cup },
  ],
})

describe("storefront variant option availability", () => {
  it("keeps a band available when another cup in that band is in stock", () => {
    const variants = [
      variant("bra-32b", "Black", "32", "B", 0),
      variant("bra-32c", "Black", "32", "C", 2),
      variant("bra-34b", "Black", "34", "B", 2),
    ]

    assert.deepEqual(
      getAvailableOptionValues(variants, { color: "Black" }, "band"),
      new Set(["32", "34"])
    )
    assert.deepEqual(
      getAvailableOptionValues(
        variants,
        { color: "Black", band: "32" },
        "cup"
      ),
      new Set(["C"])
    )
  })

  it("filters cup values to in-stock variants matching the selected band and color", () => {
    const variants = [
      variant("bra-34b", "Black", "34", "B", 0),
      variant("bra-34c", "Black", "34", "C", 2),
      variant("bra-36c", "Black", "36", "C", 2),
      variant("bra-34d-cocoa", "Cocoa", "34", "D", 2),
    ]

    assert.deepEqual(
      getAvailableOptionValues(variants, { color: "Black", band: "34" }, "cup"),
      new Set(["C"])
    )
  })

  it("filters band values while ignoring the option being changed", () => {
    const variants = [
      variant("bra-34c", "Black", "34", "C", 2),
      variant("bra-36c", "Black", "36", "C", 0),
      variant("bra-38c", "Black", "38", "C", 1),
    ]

    assert.deepEqual(
      getAvailableOptionValues(
        variants,
        { color: "Black", band: "36", cup: "C" },
        "band"
      ),
      new Set(["34", "38"])
    )
  })
})
