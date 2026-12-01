"use server"

import { sdk } from "@lib/config"
import { z } from "zod"
import { getAuthHeaders } from "./cookies"

export type WishlistItem = {
  id: string
  product_id: string
  variant_id: string | null
}

async function customerHeaders() {
  const headers = await getAuthHeaders()
  if (!("authorization" in headers)) {
    throw new Error("Sign in to save pieces to your account.")
  }
  return headers
}

export async function listWishlistItems(): Promise<WishlistItem[]> {
  const response = await sdk.client.fetch<{ items: WishlistItem[] }>(
    "/store/wishlist",
    {
      method: "GET",
      headers: await customerHeaders(),
      cache: "no-store",
    },
  )
  return response.items
}

export async function addWishlistItem(
  productId: string,
): Promise<WishlistItem> {
  const product_id = z.string().min(1).parse(productId)
  const response = await sdk.client.fetch<{ item: WishlistItem }>(
    "/store/wishlist",
    {
      method: "POST",
      body: { product_id },
      headers: await customerHeaders(),
      cache: "no-store",
    },
  )
  return response.item
}

export async function removeWishlistItem(id: string): Promise<void> {
  const itemId = z.string().min(1).parse(id)
  await sdk.client.fetch(`/store/wishlist/${encodeURIComponent(itemId)}`, {
    method: "DELETE",
    headers: await customerHeaders(),
    cache: "no-store",
  })
}
