"use server"

import { sdk } from "@lib/config"
import { z } from "zod"

const braSizeGuideSchema = z.object({
  measurement_units: z.array(z.enum(["in", "cm"])).min(2),
  inches_per_centimeter: z.number().positive(),
  band_step_inches: z.number().positive(),
  reference_band: z.number().int().positive(),
  reference_cup_index: z.number().int(),
  reference_bust_difference_inches: z.number().positive(),
  band_ranges_inches: z
    .array(
      z.object({
        band: z.number().int().positive(),
        lower_exclusive: z.number(),
        upper_inclusive: z.number(),
      })
    )
    .min(1),
  cup_conversions: z
    .array(
      z.object({
        index: z.number().int(),
        us: z.string().min(1),
        uk: z.string().min(1),
        eu: z.string().min(1),
      })
    )
    .min(1),
  eu_band_offset: z.number().int(),
})

export type BraSizeGuide = z.infer<typeof braSizeGuideSchema>

export async function retrieveBraSizeGuide(): Promise<BraSizeGuide> {
  const response = await sdk.client.fetch<unknown>("/store/size-guide", {
    method: "GET",
    cache: "no-store",
  })
  const parsed = z.object({ guide: braSizeGuideSchema }).safeParse(response)

  if (!parsed.success) {
    throw new Error("The size guide data is unavailable. Try again.")
  }

  return parsed.data.guide
}
