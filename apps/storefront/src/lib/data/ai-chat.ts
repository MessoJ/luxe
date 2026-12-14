"use server"

import { sdk } from "@lib/config"
import {
  addToCart,
  deleteLineItem,
  getOrSetCart,
  retrieveCart,
  updateCart,
  updateLineItem,
} from "@lib/data/cart"

export type AiBagItem = {
  id: string
  title: string
  variant_title: string | null
  thumbnail: string | null
  quantity: number
  unit_price: number
  total: number
}

export type AiBagSnapshot = {
  itemCount: number
  subtotalKes: number
  items: AiBagItem[]
}

export type AiRecommendedVariant = {
  id: string
  title: string
  price_kes: number | null
  color: string | null
  size: string | null
  in_stock?: boolean
}

export type AiRecommendedProduct = {
  id: string
  title: string
  handle: string
  thumbnail: string | null
  description: string | null
  categories: string[]
  min_price_kes: number | null
  colors: string[]
  sizes: string[]
  variants: AiRecommendedVariant[]
  suggested_color: string | null
  suggested_size: string | null
  suggested_quantity: number
}

export type AiChatResult =
  | {
      ok: true
      mode: "live_gemini" | "sandbox"
      reply: string
      products: AiRecommendedProduct[]
      suggested_action:
        | "browse"
        | "add_to_cart"
        | "open_order_details"
        | "open_tryon"
        | "size_help"
      quick_replies: string[]
    }
  | {
      ok: false
      blocked?: boolean
      error: string
    }

export async function sendAiChatMessage(input: {
  message: string
  history?: { role: "user" | "assistant"; content: string }[]
}): Promise<AiChatResult> {
  try {
    const response = await sdk.client.fetch<{
      mode: "live_gemini" | "sandbox"
      reply: string
      products: AiRecommendedProduct[]
      suggested_action:
        | "browse"
        | "add_to_cart"
        | "open_order_details"
        | "open_tryon"
        | "size_help"
      quick_replies: string[]
    }>("/store/ai/chat", {
      method: "POST",
      body: {
        message: input.message,
        history: input.history ?? [],
      },
      cache: "no-store",
    })

    return { ok: true, ...response }
  } catch (error) {
    const raw =
      error instanceof Error
        ? error.message
        : "I couldn't process that message right now. Please try again."
    return {
      ok: false,
      blocked:
        raw.toLowerCase().includes("security filter") ||
        raw.toLowerCase().includes("18+ adult boutique"),
      error: raw,
    }
  }
}

async function buildBagSnapshot(): Promise<AiBagSnapshot> {
  const cart = await retrieveCart(
    undefined,
    "id,item_subtotal,total,*items,*items.variant,*items.product,+items.total",
    { cache: "no-store" }
  )
  const items: AiBagItem[] = (cart?.items ?? []).map((item) => ({
    id: item.id,
    title: item.product_title || item.title,
    variant_title: item.variant_title ?? item.variant?.title ?? null,
    thumbnail: item.thumbnail ?? item.product?.thumbnail ?? null,
    quantity: item.quantity,
    unit_price: item.unit_price ?? 0,
    total: item.total ?? (item.unit_price ?? 0) * item.quantity,
  }))
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0)
  const subtotalKes = cart?.item_subtotal ?? cart?.total ?? 0
  return { itemCount, subtotalKes, items }
}

export async function getAiBagSnapshot(): Promise<AiBagSnapshot> {
  return buildBagSnapshot()
}

export async function addAiSelectionToBag(input: {
  variantId: string
  quantity: number
  countryCode: string
}): Promise<({ ok: true } & AiBagSnapshot) | { ok: false; error: string }> {
  try {
    await addToCart({
      variantId: input.variantId,
      quantity: Math.max(1, Math.min(10, input.quantity)),
      countryCode: input.countryCode,
    })

    const snapshot = await buildBagSnapshot()
    return { ok: true, ...snapshot }
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "Could not add that selection to your bag.",
    }
  }
}

export async function addMultipleAiSelectionsToBag(input: {
  items: Array<{ variantId: string; quantity: number }>
  countryCode: string
}): Promise<({ ok: true } & AiBagSnapshot) | { ok: false; error: string }> {
  try {
    const validItems = input.items.filter(
      (item) => Boolean(item.variantId) && item.quantity > 0
    )
    if (!validItems.length) {
      return { ok: false, error: "No in-stock variants available to add." }
    }

    for (const item of validItems) {
      await addToCart({
        variantId: item.variantId,
        quantity: Math.max(1, Math.min(10, item.quantity)),
        countryCode: input.countryCode,
      })
    }

    const snapshot = await buildBagSnapshot()
    return { ok: true, ...snapshot }
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "Could not add those pieces to your bag.",
    }
  }
}

export async function updateAiBagItemQuantity(input: {
  lineId: string
  quantity: number
}): Promise<({ ok: true } & AiBagSnapshot) | { ok: false; error: string }> {
  try {
    if (input.quantity <= 0) {
      await deleteLineItem(input.lineId)
    } else {
      await updateLineItem({
        lineId: input.lineId,
        quantity: Math.min(10, input.quantity),
      })
    }
    const snapshot = await buildBagSnapshot()
    return { ok: true, ...snapshot }
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "Could not update bag quantity.",
    }
  }
}

export async function removeAiBagItem(
  lineId: string
): Promise<({ ok: true } & AiBagSnapshot) | { ok: false; error: string }> {
  try {
    await deleteLineItem(lineId)
    const snapshot = await buildBagSnapshot()
    return { ok: true, ...snapshot }
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error ? error.message : "Could not remove bag item.",
    }
  }
}

export async function saveAiOrderDetails(input: {
  countryCode: string
  first_name: string
  last_name: string
  email: string
  phone: string
  address_1: string
  city: string
  province?: string
  delivery_note?: string
}): Promise<
  | { ok: true; checkoutUrl: string }
  | { ok: false; error: string }
> {
  try {
    const cart = await getOrSetCart(input.countryCode)
    if (!cart?.id) {
      return { ok: false, error: "Could not load your shopping bag." }
    }

    const addressPayload = {
      first_name: input.first_name.trim(),
      last_name: input.last_name.trim(),
      address_1: input.address_1.trim(),
      city: input.city.trim(),
      province: input.province?.trim() || "Nairobi",
      postal_code: "00100",
      country_code: input.countryCode.toLowerCase(),
      phone: input.phone.trim(),
      metadata: {
        discreet_packaging: true,
        ...(input.delivery_note?.trim()
          ? { ai_delivery_note: input.delivery_note.trim() }
          : {}),
      },
    }

    await updateCart({
      email: input.email.trim(),
      shipping_address: addressPayload,
      billing_address: addressPayload,
    })

    return {
      ok: true,
      checkoutUrl: `/${input.countryCode}/checkout?step=delivery`,
    }
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "Could not save delivery details. Please review your fields.",
    }
  }
}

export type AiTryOnResult =
  | {
      ok: true
      mode: "live_provider" | "sandbox"
      status: "generated" | "sandbox_preview"
      product_title: string
      color: string | null
      preview_url: string | null
      message: string
      retention_policy: string
    }
  | {
      ok: false
      error: string
    }

export async function submitAiTryOn(input: {
  product_id: string
  color: string | null
  image_base64: string
  mime_type: string
  adult_self_consent: boolean
}): Promise<AiTryOnResult> {
  try {
    const res = await sdk.client.fetch<{
      mode: "live_provider" | "sandbox"
      status: "generated" | "sandbox_preview"
      product_title: string
      color: string | null
      preview_url: string | null
      message: string
      retention_policy: string
    }>("/store/ai/try-on", {
      method: "POST",
      body: input,
      cache: "no-store",
    })

    return { ok: true, ...res }
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "Virtual Try-On could not process that photo.",
    }
  }
}
