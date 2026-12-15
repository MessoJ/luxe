"use server"

import { sdk } from "@lib/config"
import medusaError from "@lib/util/medusa-error"
import { HttpTypes } from "@medusajs/types"
import { revalidateTag } from "next/cache"
import { headers as nextHeaders } from "next/headers"
import { redirect } from "next/navigation"
import {
  getAuthHeaders,
  getCacheOptions,
  getCacheTag,
  getCartId,
  removeCartId,
  setCartId,
} from "./cookies"
import { getRegion } from "./regions"
import { getLocale } from "./locale-actions"
import { getSiteOrigin } from "@lib/util/site"
import { resolveCheckoutCallbackOrigin } from "@lib/util/cookie-security"
import { formatCustomerError } from "@lib/util/checkout-error"
import { z } from "zod"
import {
  LUXE_DARAJA_PROVIDER_ID,
  LUXE_PAYSTACK_PROVIDER_ID,
} from "@lib/constants"

/**
 * Retrieves a cart by its ID. If no ID is provided, it will use the cart ID from the cookies.
 * @param cartId - optional - The ID of the cart to retrieve.
 * @returns The cart object if found, or null if not found.
 */
export async function retrieveCart(
  cartId?: string,
  fields?: string,
  options?: { cache?: "force-cache" | "no-store" },
) {
  const id = cartId || (await getCartId())
  fields ??=
    "*items, *region, *items.product, +items.product.metadata, *items.variant, *items.thumbnail, *items.metadata, +items.total, +item_total, *promotions, +shipping_methods.name"

  if (!id) {
    return null
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  const cacheOptions =
    options?.cache === "no-store" ? {} : await getCacheOptions("carts")

  return await sdk.client
    .fetch<HttpTypes.StoreCartResponse>(`/store/carts/${id}`, {
      method: "GET",
      query: {
        fields,
      },
      headers,
      ...(options?.cache === "no-store"
        ? { cache: "no-store" as const }
        : { next: cacheOptions, cache: "force-cache" as const }),
    })
    .then(({ cart }: { cart: HttpTypes.StoreCart }) => cart)
    .catch(() => null)
}

export async function getOrSetCart(countryCode: string) {
  const region = await getRegion(countryCode)

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`)
  }

  let cart = await retrieveCart(undefined, "id,region_id")

  const headers = {
    ...(await getAuthHeaders()),
  }

  if (!cart) {
    const locale = await getLocale()
    const cartResp = await sdk.store.cart.create(
      { region_id: region.id, locale: locale || undefined },
      {},
      headers,
    )
    cart = cartResp.cart

    await setCartId(cart.id)

    const cartCacheTag = await getCacheTag("carts")
    revalidateTag(cartCacheTag, { expire: 0 })
  }

  if (cart && cart?.region_id !== region.id) {
    await sdk.store.cart.update(cart.id, { region_id: region.id }, {}, headers)
    const cartCacheTag = await getCacheTag("carts")
    revalidateTag(cartCacheTag, { expire: 0 })
  }

  return cart
}

export async function updateCart(data: HttpTypes.StoreUpdateCart) {
  const cartId = await getCartId()

  if (!cartId) {
    throw new Error(
      "Your bag session wasn't ready yet. Refresh the page or add an item first."
    )
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .update(cartId, data, {}, headers)
    .then(async ({ cart }: { cart: HttpTypes.StoreCart }) => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag, { expire: 0 })

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      revalidateTag(fulfillmentCacheTag, { expire: 0 })

      return cart
    })
    .catch(medusaError)
}

export async function addToCart({
  variantId,
  quantity,
  countryCode,
}: {
  variantId: string
  quantity: number
  countryCode: string
}) {
  if (!variantId) {
    throw new Error("Select a size and colour before adding this item to your bag.")
  }

  const cart = await getOrSetCart(countryCode)

  if (!cart) {
    throw new Error("We couldn't prepare your bag right now. Please try again.")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  await sdk.store.cart
    .createLineItem(
      cart.id,
      {
        variant_id: variantId,
        quantity,
      },
      {},
      headers,
    )
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag, { expire: 0 })

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      revalidateTag(fulfillmentCacheTag, { expire: 0 })
    })
    .catch(medusaError)
}

export async function addLookToCart({
  countryCode,
  lookId,
  pieces,
}: {
  countryCode: string
  lookId: string
  pieces: { look_item_id: string; variant_id: string }[]
}) {
  if (!lookId || pieces.length < 2 || pieces.length > 3) {
    throw new Error("Select every piece in the look before adding it")
  }

  const cart = await getOrSetCart(countryCode)
  const headers = {
    ...(await getAuthHeaders()),
  }

  const response = await sdk.client.fetch<unknown>(
    `/store/carts/${encodeURIComponent(cart.id)}/looks/${encodeURIComponent(lookId)}`,
    {
      method: "POST",
      body: { pieces },
      headers,
    },
  )

  z.object({ cart: z.object({ id: z.string() }) }).parse(response)

  const updatedCart = await retrieveCart(cart.id, undefined, {
    cache: "no-store",
  })
  if (!updatedCart) {
    throw new Error(
      "The look was added, but the updated bag could not be loaded",
    )
  }

  const cartCacheTag = await getCacheTag("carts")
  revalidateTag(cartCacheTag, { expire: 0 })

  const fulfillmentCacheTag = await getCacheTag("fulfillment")
  revalidateTag(fulfillmentCacheTag, { expire: 0 })

  return updatedCart
}

export async function updateLineItem({
  lineId,
  quantity,
}: {
  lineId: string
  quantity: number
}) {
  if (!lineId) {
    throw new Error("Select an item in your bag to update its quantity.")
  }

  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("Your bag could not be found. Refresh the page and try again.")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  await sdk.store.cart
    .updateLineItem(cartId, lineId, { quantity }, {}, headers)
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag, { expire: 0 })

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      revalidateTag(fulfillmentCacheTag, { expire: 0 })
    })
    .catch(medusaError)
}

export async function deleteLineItem(lineId: string) {
  if (!lineId) {
    throw new Error("Select an item in your bag to remove it.")
  }

  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("Your bag could not be found. Refresh the page and try again.")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  await sdk.store.cart
    .deleteLineItem(cartId, lineId, {}, headers)
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag, { expire: 0 })

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      revalidateTag(fulfillmentCacheTag, { expire: 0 })
    })
    .catch(medusaError)
}

export async function setShippingMethod({
  cartId,
  shippingMethodId,
}: {
  cartId: string
  shippingMethodId: string
}) {
  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .addShippingMethod(cartId, { option_id: shippingMethodId }, {}, headers)
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag, { expire: 0 })
    })
    .catch(medusaError)
}

type ShippingDetailsInput =
  | { kind: "rider"; mapPin?: string }
  | { kind: "mtaani"; pickupAgent: string }
  | { kind: "fargo"; fargoTownAndBranch: string }

export async function saveShippingAddressDetails(
  details: ShippingDetailsInput,
) {
  if (!details || !["rider", "mtaani", "fargo"].includes(details.kind)) {
    throw new Error("A valid delivery method is required")
  }

  const cart = await retrieveCart(undefined, "id,*shipping_address")
  const address = cart?.shipping_address
  if (!cart || !address) {
    throw new Error("A shipping address is required before selecting delivery")
  }

  const metadata = { ...(address.metadata ?? {}) }
  delete metadata.pickup_agent
  delete metadata.fargo_town_and_branch
  delete metadata.estate_building_name
  delete metadata.map_pin

  if (details.kind === "mtaani") {
    const pickupAgent = details.pickupAgent.trim()
    if (pickupAgent.length < 2 || pickupAgent.length > 120) {
      throw new Error("Enter a valid Pick-Up Mtaani agent")
    }
    metadata.pickup_agent = pickupAgent
  } else if (details.kind === "fargo") {
    const fargoTownAndBranch = details.fargoTownAndBranch.trim()
    if (fargoTownAndBranch.length < 3 || fargoTownAndBranch.length > 300) {
      throw new Error(
        "Enter the town and nearest Fargo branch or street address",
      )
    }
    metadata.fargo_town_and_branch = fargoTownAndBranch
  } else {
    metadata.estate_building_name = address.address_1 ?? ""
    const mapPin = details.mapPin?.trim()
    if (mapPin && mapPin.length > 500) {
      throw new Error("The map pin must be 500 characters or fewer")
    }
    if (mapPin) {
      metadata.map_pin = mapPin
    }
  }

  return updateCart({
    shipping_address: {
      first_name: address.first_name,
      last_name: address.last_name,
      address_1: address.address_1,
      address_2: address.address_2,
      company: address.company,
      postal_code: address.postal_code,
      city: address.city,
      country_code: address.country_code,
      province: address.province,
      phone: address.phone,
      metadata,
    },
  })
}

export async function initiatePaymentSession(
  cart: HttpTypes.StoreCart,
  data: HttpTypes.StoreInitializePaymentSession,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const headers = {
    ...(await getAuthHeaders()),
  }

  if (data.provider_id === LUXE_PAYSTACK_PROVIDER_ID && !cart.email) {
    return {
      ok: false,
      error: "Add your email address before continuing to Paystack.",
    }
  }

  if (
    data.provider_id === LUXE_DARAJA_PROVIDER_ID &&
    !cart.shipping_address?.phone
  ) {
    return {
      ok: false,
      error:
        "Add a mobile number to your delivery address before choosing M-Pesa.",
    }
  }

  let paymentData = data
  if (data.provider_id === LUXE_PAYSTACK_PROVIDER_ID) {
    const callback = await buildPaystackCallbackUrl(cart)
    if ("error" in callback) {
      return { ok: false, error: callback.error }
    }

    paymentData = {
      ...data,
      data: {
        ...data.data,
        cart_id: cart.id,
        email: cart.email,
        callback_url: callback.url,
      },
    }
  }

  if (data.provider_id === LUXE_DARAJA_PROVIDER_ID) {
    paymentData = {
      ...paymentData,
      data: {
        ...paymentData.data,
        phone_number: cart.shipping_address?.phone,
      },
    }
  }

  try {
    await sdk.store.payment
      .initiatePaymentSession(cart, paymentData, {}, headers)
    const cartCacheTag = await getCacheTag("carts")
    revalidateTag(cartCacheTag, { expire: 0 })
    return { ok: true }
  } catch (cause) {
    console.error("Failed to initiate payment session:", cause)
    return {
      ok: false,
      error: formatCustomerError(
        cause,
        "Could not start payment session. Please try again.",
      ),
    }
  }
}

export async function getMpesaPaymentStatus(cartId: string): Promise<{
  status: "pending" | "captured" | "failed" | "error"
}> {
  if (!cartId) {
    return { status: "error" }
  }

  try {
    const headers = {
      ...(await getAuthHeaders()),
    }
    const response = await sdk.client.fetch<{ status?: string }>(
      `/store/carts/${cartId}/mpesa-status`,
      {
        method: "GET",
        headers,
        cache: "no-store",
      },
    )

    if (
      response?.status === "pending" ||
      response?.status === "captured" ||
      response?.status === "failed"
    ) {
      return { status: response.status }
    }

    return { status: "error" }
  } catch {
    return { status: "error" }
  }
}

export async function resendMpesaPrompt(
  cartId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const cart = await retrieveCart(cartId)
  if (!cart) {
    return {
      ok: false,
      error: "We could not find your cart. Refresh the page and try again.",
    }
  }

  return initiatePaymentSession(cart, {
    provider_id: LUXE_DARAJA_PROVIDER_ID,
  })
}

async function buildPaystackCallbackUrl(
  cart: HttpTypes.StoreCart,
): Promise<{ url: string } | { error: string }> {
  const countryCode =
    cart.shipping_address?.country_code?.toLowerCase() ??
    cart.region?.countries
      ?.find((country) => country.iso_2)
      ?.iso_2?.toLowerCase()

  if (!countryCode || !/^[a-z]{2}$/.test(countryCode)) {
    return {
      error: "Choose a delivery address before continuing to Paystack.",
    }
  }

  const hdrs = await nextHeaders()
  const resolved = resolveCheckoutCallbackOrigin({
    origin: hdrs.get("origin"),
    forwardedProto: hdrs.get("x-forwarded-proto"),
    forwardedHost: hdrs.get("x-forwarded-host"),
    host: hdrs.get("host"),
    fallbackOrigin: await getSiteOrigin(),
  })

  if ("error" in resolved) {
    return resolved
  }

  const callback = new URL("/api/paystack-return", resolved.origin)
  callback.searchParams.set("cart_id", cart.id)
  callback.searchParams.set("country_code", countryCode)
  return { url: callback.toString() }
}

export async function applyPromotions(codes: string[]) {
  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("Your bag wasn't found. Add an item to start a fresh bag.")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .update(cartId, { promo_codes: codes }, {}, headers)
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag, { expire: 0 })

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      revalidateTag(fulfillmentCacheTag, { expire: 0 })
    })
    .catch(medusaError)
}

export async function requestGuestEmailVerification() {
  const cart = await retrieveCart(undefined, "id,email,customer_id")
  if (!cart?.id) {
    throw new Error("Your bag wasn't found. Return to checkout and try again.")
  }
  const headers = {
    ...(await getAuthHeaders()),
  }
  if ("authorization" in headers) {
    throw new Error(
      "Signed-in customer accounts do not need guest verification",
    )
  }
  if (!cart.email) {
    throw new Error("Enter your checkout email before requesting verification")
  }

  await sdk.client
    .fetch(`/store/carts/${cart.id}/guest-email-verification`, {
      method: "POST",
      body: { email: cart.email },
      headers,
    })
    .catch(medusaError)

  const cartCacheTag = await getCacheTag("carts")
  revalidateTag(cartCacheTag, { expire: 0 })
}

export async function confirmGuestEmailVerification(
  cartId: string,
  token: string,
): Promise<{ verified: boolean; error?: string }> {
  try {
    await sdk.client.fetch("/store/guest-email-verification", {
      method: "POST",
      body: { cart_id: cartId, token },
    })
    const cartCacheTag = await getCacheTag("carts")
    revalidateTag(cartCacheTag, { expire: 0 })
    return { verified: true }
  } catch (error) {
    return {
      verified: false,
      error: error instanceof Error ? error.message : String(error),
    }
  }
}

export async function submitPromotionForm(
  currentState: unknown,
  formData: FormData,
) {
  const code = formData.get("code") as string
  try {
    await applyPromotions([code])
  } catch (error) {
    if (error instanceof Error) {
      return error.message
    }

    throw error
  }
}

// TODO: Pass a POJO instead of a form entity here
export async function setAddresses(currentState: unknown, formData: FormData) {
  try {
    if (!formData) {
      throw new Error(
        "Your address details weren't received. Check your entries and try again."
      )
    }
    const cartId = await getCartId()
    if (!cartId) {
      throw new Error(
        "Your bag session wasn't found. Return to your bag and try again."
      )
    }
    const currentCart = await retrieveCart(
      cartId,
      "id,*shipping_address,metadata",
    )
    if (!currentCart) {
      throw new Error("The current cart could not be loaded")
    }

    const getTextValue = (name: string) => {
      const value = formData.get(name)
      return typeof value === "string" ? value : null
    }

    const data: HttpTypes.StoreUpdateCart = {
      shipping_address: {
        first_name: getTextValue("shipping_address.first_name"),
        last_name: getTextValue("shipping_address.last_name"),
        address_1: getTextValue("shipping_address.address_1"),
        address_2: "",
        company: getTextValue("shipping_address.company"),
        postal_code: getTextValue("shipping_address.postal_code"),
        city: getTextValue("shipping_address.city"),
        country_code: getTextValue("shipping_address.country_code"),
        province: getTextValue("shipping_address.province"),
        phone: getTextValue("shipping_address.phone"),
        metadata: {
          ...(currentCart.shipping_address?.metadata ?? {}),
          delivery_area_label: getTextValue("shipping_address.city"),
        },
      },
      email: getTextValue("email"),
      metadata: {
        ...(currentCart.metadata ?? {}),
        discreet_packaging: formData.get("discreet_packaging") === "on",
      },
    }

    const sameAsBilling = formData.get("same_as_billing")
    if (sameAsBilling === "on") data.billing_address = data.shipping_address

    if (sameAsBilling !== "on")
      data.billing_address = {
        first_name: getTextValue("billing_address.first_name"),
        last_name: getTextValue("billing_address.last_name"),
        address_1: getTextValue("billing_address.address_1"),
        address_2: "",
        company: getTextValue("billing_address.company"),
        postal_code: getTextValue("billing_address.postal_code"),
        city: getTextValue("billing_address.city"),
        country_code: getTextValue("billing_address.country_code"),
        province: getTextValue("billing_address.province"),
        phone: getTextValue("billing_address.phone"),
      }
    await updateCart(data)
  } catch (error) {
    if (error instanceof Error) {
      return error.message
    }

    throw error
  }

  redirect(
    `/${formData.get("shipping_address.country_code")}/checkout?step=delivery`,
  )
}

/**
 * Places an order for a cart. If no cart ID is provided, it will use the cart ID from the cookies.
 * @param cartId - optional - The ID of the cart to place an order for.
 * @returns The cart object if the order was successful, or null if not.
 */
export async function placeOrder(cartId?: string) {
  const id = cartId || (await getCartId())

  if (!id) {
    throw new Error("No existing cart found when placing an order")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  const cartRes = await sdk.store.cart
    .complete(id, {}, headers)
    .then(async (cartRes) => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag, { expire: 0 })
      return cartRes
    })
    .catch(medusaError)

  if (cartRes?.type === "order") {
    const countryCode =
      cartRes.order.shipping_address?.country_code?.toLowerCase()

    const orderCacheTag = await getCacheTag("orders")
    revalidateTag(orderCacheTag, { expire: 0 })

    removeCartId()
    redirect(`/${countryCode}/order/${cartRes?.order.id}/confirmed`)
  }

  return cartRes.cart
}

/**
 * Updates the countrycode param and revalidates the regions cache
 * @param regionId
 * @param countryCode
 */
export async function updateRegion(countryCode: string, currentPath: string) {
  const cartId = await getCartId()
  const region = await getRegion(countryCode)

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`)
  }

  if (cartId) {
    await updateCart({ region_id: region.id })
    const cartCacheTag = await getCacheTag("carts")
    revalidateTag(cartCacheTag, { expire: 0 })
  }

  const regionCacheTag = await getCacheTag("regions")
  revalidateTag(regionCacheTag, { expire: 0 })

  const productsCacheTag = await getCacheTag("products")
  revalidateTag(productsCacheTag, { expire: 0 })

  redirect(`/${countryCode}${currentPath}`)
}

export async function listCartOptions() {
  const cartId = await getCartId()
  const headers = {
    ...(await getAuthHeaders()),
  }
  const next = {
    ...(await getCacheOptions("shippingOptions")),
  }

  return await sdk.client.fetch<{
    shipping_options: HttpTypes.StoreCartShippingOption[]
  }>("/store/shipping-options", {
    query: { cart_id: cartId },
    next,
    headers,
    cache: "force-cache",
  })
}
