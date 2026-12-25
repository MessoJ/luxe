"use server"

import { sdk } from "@lib/config"
import { getProductPrice } from "@lib/util/get-product-price"
import { getStoreMediaMetadataForUrl } from "@lib/util/store-media-metadata"
import { listProducts, listProductsByIds } from "@lib/data/products"
import { listCategories } from "@lib/data/categories"
import { getStorefrontSettings } from "@lib/data/storefront-settings"
import { HttpTypes } from "@medusajs/types"
import { z } from "zod"

const StoreLookSchema = z.object({
  id: z.string(),
  look_number: z.string(),
  title: z.string(),
  handle: z.string(),
  subtitle: z.string().nullable(),
  description: z.string().nullable(),
  hero_image_url: z.string().nullable(),
  cutout_image_url: z.string().nullable(),
  sort_order: z.number(),
  hotspots: z.object({
    points: z.array(
      z.object({
        look_item_id: z.string(),
        x: z.number(),
        y: z.number(),
      })
    ),
  }),
  metadata: z.record(z.string(), z.unknown()).nullable(),
  bundle_price_kes: z.number(),
  compare_at_price_kes: z.number().nullable(),
  items: z.array(
    z.object({
      id: z.string(),
      look_id: z.string(),
      product_id: z.string(),
      label: z.string(),
      position: z.number(),
      quantity: z.number(),
    })
  ),
})

const StoreLooksResponseSchema = z.object({
  looks: z.array(StoreLookSchema),
})

export type StoreLook = z.infer<typeof StoreLookSchema>

export type CartLookSuggestion = {
  id: string
  look_number: string
  title: string
  bundle_price_kes: number
  pieces: {
    look_item_id: string
    label: string
    product_id: string
    handle: string
    title: string
    thumbnail: string | null
    metadata: unknown
    price: string | null
  }[]
}

export type CartCategorySuggestion = {
  id: string
  handle: string
  title: string
  thumbnail: string | null
  metadata: unknown
  price: string | null
}

export async function listPublishedLooks(): Promise<StoreLook[]> {
  const response = await sdk.client.fetch<unknown>("/store/looks", {
    method: "GET",
    cache: "force-cache",
    next: { revalidate: 300, tags: ["looks", "storefront"] },
  })

  return StoreLooksResponseSchema.parse(response).looks
}

const CartSuggestionsInputSchema = z.object({
  countryCode: z.string().length(2),
  productIds: z.array(z.string().min(1)).max(50),
})

export async function listCartSuggestions(input: {
  countryCode: string
  productIds: string[]
}): Promise<{
  looks: CartLookSuggestion[]
  categoryProducts: CartCategorySuggestion[]
}> {
  const { countryCode, productIds } = CartSuggestionsInputSchema.parse(input)
  const cartProductIds = Array.from(new Set(productIds))

  if (!cartProductIds.length) {
    return { looks: [], categoryProducts: [] }
  }

  const [looks, cartProducts, settings] = await Promise.all([
    listPublishedLooks(),
    listProductsByIds({ countryCode, productIds: cartProductIds }),
    getStorefrontSettings(),
  ])
  const cartProductIdSet = new Set(cartProductIds)
  const partialLooks = looks
    .map((look) => ({
      look,
      pieces: look.items.filter(
        (item) =>
          cartProductIdSet.has(item.product_id) === false
      ),
      isInCart: look.items.some((item) =>
        cartProductIdSet.has(item.product_id)
      ),
    }))
    .filter(({ isInCart, pieces }) => isInCart && pieces.length > 0)
  const missingProductIds = Array.from(
    new Set(partialLooks.flatMap(({ pieces }) => pieces.map((piece) => piece.product_id)))
  )
  const missingProducts = await listProductsByIds({
    countryCode,
    productIds: missingProductIds,
  })
  const missingProductsById = new Map(
    missingProducts.map((product) => [product.id, product])
  )
  const lookSuggestions = partialLooks.map(({ look, pieces }) => ({
    id: look.id,
    look_number: look.look_number,
    title: look.title,
    bundle_price_kes: look.bundle_price_kes,
    pieces: pieces.map((piece) => {
      const product = missingProductsById.get(piece.product_id)
      if (!product) {
        throw new Error(
          `Look ${look.look_number} references missing product ${piece.product_id}`
        )
      }

      const thumbnail = product.thumbnail ?? null
      return {
        look_item_id: piece.id,
        label: piece.label,
        product_id: product.id,
        handle: product.handle,
        title: product.title,
        thumbnail,
        metadata: getStoreMediaMetadataForUrl(product.metadata, thumbnail),
        price:
          getProductPrice({ product }).cheapestPrice?.calculated_price ?? null,
      }
    }),
  }))

  const cartCategoryHandles = new Set(
    cartProducts.flatMap((product) =>
      (product.categories ?? []).flatMap((category) =>
        category.handle ? [category.handle] : []
      )
    )
  )
  const suggestedCategoryHandles = Array.from(
    new Set(
      settings.complete_the_look_pair_rules.flatMap((rule) =>
        cartCategoryHandles.has(rule.source_category_handle)
          ? rule.suggested_category_handles
          : []
      )
    )
  )
  const allCategories = suggestedCategoryHandles.length
    ? await listCategories({ limit: 100 })
    : []
  const categoryIds = allCategories
    .filter((category) => suggestedCategoryHandles.includes(category.handle))
    .map((category) => category.id)
  const categoryLimit = Math.max(
    0,
    settings.cart_suggestion_limit - lookSuggestions.length
  )
  const categoryResult = categoryIds.length && categoryLimit
    ? await listProducts({
        countryCode,
        queryParams: { category_id: categoryIds, limit: categoryLimit + 1 },
      })
    : null
  const categoryProductIds = new Set([
    ...cartProductIds,
    ...missingProductIds,
  ])
  const categorySuggestions = (categoryResult?.response.products ?? [])
    .filter((product) => !categoryProductIds.has(product.id))
    .slice(0, categoryLimit)
    .map((product: HttpTypes.StoreProduct) => {
      const thumbnail = product.thumbnail ?? null
      return {
        id: product.id,
        handle: product.handle,
        title: product.title,
        thumbnail,
        metadata: getStoreMediaMetadataForUrl(product.metadata, thumbnail),
        price:
          getProductPrice({ product }).cheapestPrice?.calculated_price ?? null,
      }
    })

  return {
    looks: lookSuggestions.slice(0, settings.cart_suggestion_limit),
    categoryProducts: categorySuggestions,
  }
}
