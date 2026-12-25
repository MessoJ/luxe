"use server"

import { sdk } from "@lib/config"
import { z } from "zod"

const StoreShippingPolicySchema = z.object({
  free_standard_delivery_threshold_kes: z.number().positive(),
  methods: z.array(
    z.object({
      code: z.string(),
      name: z.string(),
      free_shipping_eligible: z.boolean(),
      cutoff: z.string(),
      delivery_estimate: z.string(),
    })
  ),
})

export type StoreShippingPolicy = z.infer<typeof StoreShippingPolicySchema>

export async function getStoreShippingPolicy(): Promise<StoreShippingPolicy> {
  const response = await sdk.client.fetch<unknown>("/store/shipping-policy", {
    method: "GET",
    cache: "force-cache",
    next: { revalidate: 3600, tags: ["shipping-policy", "storefront"] },
  })

  return StoreShippingPolicySchema.parse(response)
}
