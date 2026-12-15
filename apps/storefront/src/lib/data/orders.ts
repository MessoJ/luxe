"use server"

import { sdk } from "@lib/config"
import { formatCustomerError } from "@lib/util/checkout-error"
import medusaError from "@lib/util/medusa-error"
import { getAuthHeaders, getCacheOptions } from "./cookies"
import { HttpTypes } from "@medusajs/types"

export type ShipmentStatus =
  | "accepted"
  | "packing"
  | "dispatched"
  | "out_for_delivery"
  | "delivered"

export type ShipmentEvent = {
  event_id: string | null
  status: ShipmentStatus
  source: string
  courier: string | null
  estimated_delivery_at: string | null
  occurred_at: string
}

export type OrderShipment = {
  id: string
  order_id: string
  status: ShipmentStatus
  courier: string | null
  estimated_delivery_at: string | null
  events: { milestones: ShipmentEvent[] }
}

export const retrieveOrder = async (id: string) => {
  const headers = {
    ...(await getAuthHeaders()),
  }

  const next = {
    ...(await getCacheOptions("orders")),
  }

  return sdk.client
    .fetch<HttpTypes.StoreOrderResponse>(`/store/orders/${id}`, {
      method: "GET",
      query: {
        fields:
          "*payment_collections.payments,*items,*items.detail,*items.metadata,*items.variant,*items.product,+items.product.metadata,*shipping_address,cart.id",
      },
      headers,
      next,
      cache: "force-cache",
    })
    .then(({ order }) => order)
    .catch((err) => medusaError(err))
}

export const retrieveOrderShipment = async (
  id: string
): Promise<OrderShipment | null> => {
  const headers = {
    ...(await getAuthHeaders()),
  }

  const { shipment } = await sdk.client.fetch<{
    shipment: OrderShipment | null
  }>(`/store/customers/me/orders/${encodeURIComponent(id)}/tracking`, {
    method: "GET",
    headers,
    cache: "no-store",
  })

  return shipment
}

export const listOrderReturnShippingOptions = async (id: string) => {
  const headers = {
    ...(await getAuthHeaders()),
  }
  const { order } = await sdk.client.fetch<
    HttpTypes.StoreOrderResponse & {
      order: HttpTypes.StoreOrder & { cart?: { id: string } | null }
    }
  >(`/store/orders/${encodeURIComponent(id)}`, {
    method: "GET",
    query: { fields: "id,cart.id" },
    headers,
    cache: "no-store",
  })

  if (!order.cart?.id) {
    return []
  }

  const { shipping_options } = await sdk.store.fulfillment.listCartOptions(
    { cart_id: order.cart.id, is_return: true },
    headers,
  )

  return shipping_options
}

export const listOrders = async (
  limit: number = 10,
  offset: number = 0,
  filters?: Record<string, unknown>
) => {
  const headers = {
    ...(await getAuthHeaders()),
  }

  const next = {
    ...(await getCacheOptions("orders")),
  }

  return sdk.client
    .fetch<HttpTypes.StoreOrderListResponse>(`/store/orders`, {
      method: "GET",
      query: {
        limit,
        offset,
        order: "-created_at",
        fields: "*items,+items.metadata,*items.variant,*items.product",
        ...filters,
      },
      headers,
      next,
      cache: "force-cache",
    })
    .then(({ orders }) => orders)
    .catch((err) => medusaError(err))
}

export const createTransferRequest = async (
  state: {
    success: boolean
    error: string | null
    order: HttpTypes.StoreOrder | null
  },
  formData: FormData
): Promise<{
  success: boolean
  error: string | null
  order: HttpTypes.StoreOrder | null
}> => {
  const id = formData.get("order_id") as string

  if (!id) {
    return {
      success: false,
      error: "Enter your order ID (for example, order_01...) before requesting a transfer.",
      order: null,
    }
  }

  const headers = await getAuthHeaders()

  return await sdk.store.order
    .requestTransfer(
      id,
      {},
      {
        fields: "id, email",
      },
      headers
    )
    .then(({ order }) => ({ success: true, error: null, order }))
    .catch((err) => ({
      success: false,
      error: formatCustomerError(
        err,
        "We couldn't request a transfer for that order right now. Check the order ID and try again.",
        "order"
      ),
      order: null,
    }))
}

export const acceptTransferRequest = async (id: string, token: string) => {
  const headers = await getAuthHeaders()

  return await sdk.store.order
    .acceptTransfer(id, { token }, {}, headers)
    .then(({ order }) => ({ success: true, error: null, order }))
    .catch((err) => ({
      success: false,
      error: formatCustomerError(
        err,
        "We couldn't accept that order transfer right now. Please try again.",
        "order"
      ),
      order: null,
    }))
}

export const declineTransferRequest = async (id: string, token: string) => {
  const headers = await getAuthHeaders()

  return await sdk.store.order
    .declineTransfer(id, { token }, {}, headers)
    .then(({ order }) => ({ success: true, error: null, order }))
    .catch((err) => ({
      success: false,
      error: formatCustomerError(
        err,
        "We couldn't decline that order transfer right now. Please try again.",
        "order"
      ),
      order: null,
    }))
}
