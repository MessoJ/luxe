import { describe, expect, it } from "vitest"
import {
  getReturnableQuantity,
  isHygieneSealed,
  isWithinReturnWindow,
  RETURN_WINDOW_MS,
} from "../src/modules/luxe-returns/policy"

describe("return eligibility policy", () => {
  it("excludes quantities already requested, received, or dismissed", () => {
    expect(getReturnableQuantity(3, 1, 1, 0)).toBe(1)
    expect(getReturnableQuantity(3, 1, 1, 1)).toBe(0)
    expect(getReturnableQuantity(0, 0, 0, 0)).toBe(0)
  })

  it("accepts delivery within the 14-day window and rejects missing, stale, or future delivery", () => {
    const now = Date.parse("2026-12-04T12:00:00.000Z")
    const inWindow = new Date(now - RETURN_WINDOW_MS).toISOString()
    const stale = new Date(now - RETURN_WINDOW_MS - 1).toISOString()
    const future = new Date(now + 1).toISOString()

    expect(isWithinReturnWindow(inWindow, now)).toBe(true)
    expect(isWithinReturnWindow(stale, now)).toBe(false)
    expect(isWithinReturnWindow(future, now)).toBe(false)
    expect(isWithinReturnWindow(null, now)).toBe(false)
  })

  it("only treats explicitly flagged products as hygiene-sealed", () => {
    expect(isHygieneSealed({ hygiene_sealed: true })).toBe(true)
    expect(isHygieneSealed({ hygiene_sealed: false })).toBe(false)
    expect(isHygieneSealed(null)).toBe(false)
  })
})
