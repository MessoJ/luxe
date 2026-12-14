import {
  formatDiscreetPackaging,
  formatShippingMethods,
} from "../../lib/order-fulfillment-summary-data"

describe("formatDiscreetPackaging", () => {
  it("shows persisted true and false values without treating missing data as false", () => {
    expect(formatDiscreetPackaging(true)).toBe("Yes")
    expect(formatDiscreetPackaging(false)).toBe("No")
    expect(formatDiscreetPackaging(undefined)).toBe("Not recorded")
    expect(formatDiscreetPackaging("true")).toBe("Not recorded")
  })
})

describe("formatShippingMethods", () => {
  it("shows all selected method names and ignores blank values", () => {
    expect(
      formatShippingMethods([
        { name: " Nairobi Rider " },
        { name: "" },
        { name: "Fargo Standard" },
      ]),
    ).toBe("Nairobi Rider, Fargo Standard")
  })

  it("reports missing shipping method data explicitly", () => {
    expect(formatShippingMethods(undefined)).toBe("Not recorded")
    expect(formatShippingMethods([])).toBe("Not recorded")
  })
})
