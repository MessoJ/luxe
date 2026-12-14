import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { hashIdentifier } from "../modules/luxe-marketing/tracking"
import { dispatchPurchaseConversionWorkflow } from "../workflows/luxe-marketing"

type OrderMetadata = {
  attribution?: {
    consent_advertising?: boolean
    utm_source?: string | null
    utm_medium?: string | null
    utm_campaign?: string | null
    fbclid?: string | null
    ttclid?: string | null
    gclid?: string | null
  }
  luxe_purchase_event_id?: string | null
}

type OrderItemNode = {
  product_id?: string | null
  quantity?: number | null
  unit_price?: number | null
}

export async function dispatchOrderPurchaseConversion(
  orderId: string,
  container: MedusaContainer,
): Promise<void> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: orders } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "currency_code",
      "total",
      "metadata",
      "created_at",
      "items.product_id",
      "items.quantity",
      "items.unit_price",
    ],
    filters: { id: orderId },
  })

  const order = orders[0] as
    | {
        id: string
        currency_code?: string | null
        total?: number | string | null
        metadata?: OrderMetadata | null
        created_at?: string | Date | null
        items?: OrderItemNode[] | null
      }
    | undefined

  if (!order) {
    return
  }

  const attribution = order.metadata?.attribution
  if (attribution?.consent_advertising !== true) {
    return
  }

  const eventId = order.metadata?.luxe_purchase_event_id || `purchase-${order.id}`
  const items = order.items ?? []
  const productIds = Array.from(
    new Set(
      items
        .map((item) => item.product_id)
        .filter((id): id is string => Boolean(id)),
    ),
  )

  const categoryByProductId = new Map<string, string>()
  if (productIds.length) {
    const { data: products } = await query.graph({
      entity: "product",
      fields: ["id", "categories.name"],
      filters: { id: productIds },
    })
    for (const product of products as {
      id: string
      categories?: { name?: string | null }[] | null
    }[]) {
      const cat = product.categories?.[0]?.name
      if (cat) {
        categoryByProductId.set(product.id, cat)
      }
    }
  }

  const eventTimeSec = Math.floor(
    (order.created_at ? new Date(order.created_at) : new Date()).getTime() /
      1000,
  )
  const valueKes = Number(order.total ?? 0) || 0

  await dispatchPurchaseConversionWorkflow(container).run({
    input: {
      order_id: order.id,
      event_id: eventId,
      event_time_sec: eventTimeSec,
      currency: order.currency_code || "KES",
      value_kes: valueKes,
      external_id_hash: hashIdentifier(order.id),
      attribution: {
        utm_source: attribution.utm_source ?? null,
        utm_medium: attribution.utm_medium ?? null,
        utm_campaign: attribution.utm_campaign ?? null,
        fbclid: attribution.fbclid ?? null,
        ttclid: attribution.ttclid ?? null,
        gclid: attribution.gclid ?? null,
      },
      items: items
        .filter((item): item is OrderItemNode & { product_id: string } =>
          Boolean(item.product_id),
        )
        .map((item) => ({
          product_id: item.product_id,
          category: categoryByProductId.get(item.product_id) ?? null,
          quantity: Number(item.quantity ?? 1) || 1,
          unit_price_kes: Number(item.unit_price ?? 0) || 0,
        })),
    },
  })
}

export default async function purchaseConversionSubscriber({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>): Promise<void> {
  await dispatchOrderPurchaseConversion(data.id, container)
}

export const config: SubscriberConfig = {
  event: "order.placed",
}
