import type {
  SubscriberArgs,
  SubscriberConfig,
} from "@medusajs/framework"
import { syncProductMediaMetadata } from "../lib/product-media-metadata"

export default async function syncProductMedia({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  await syncProductMediaMetadata(data.id, container)
}

export const config: SubscriberConfig = {
  event: ["product.created", "product.updated"],
}
