import { sdk } from "@lib/config"
import { LUXE_PAYSTACK_PROVIDER_ID } from "@lib/constants"
import { placeOrder } from "@lib/data/cart"
import { getAuthHeaders, setCartId } from "@lib/data/cookies"
import { HttpTypes } from "@medusajs/types"
import { unstable_rethrow } from "next/navigation"
import { NextRequest, NextResponse } from "next/server"

const isValidCountryCode = (value: string | null): value is string =>
  value !== null && /^[a-z]{2}$/i.test(value)

export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl
  const cartId = searchParams.get("cart_id")
  const countryCode = searchParams.get("country_code")
  const reference = searchParams.get("reference")
  const transactionReference = searchParams.get("trxref")
  const prefix = isValidCountryCode(countryCode) ? `/${countryCode}` : ""
  const returnToCart = () =>
    NextResponse.redirect(`${origin}${prefix}/cart?error=payment_failed`)

  if (
    !cartId ||
    !reference ||
    transactionReference !== reference ||
    !isValidCountryCode(countryCode)
  ) {
    return returnToCart()
  }

  const headers = { ...(await getAuthHeaders()) }
  const cart = await sdk.client
    .fetch<HttpTypes.StoreCartResponse>(`/store/carts/${cartId}`, {
      method: "GET",
      query: {
        fields: "id,*region.countries,*payment_collection.payment_sessions",
      },
      headers,
      cache: "no-store",
    })
    .then(({ cart: responseCart }) => responseCart)
    .catch(() => null)

  const paymentSession = cart?.payment_collection?.payment_sessions?.find(
    (session) =>
      session.provider_id === LUXE_PAYSTACK_PROVIDER_ID &&
      session.data?.reference === reference &&
      ["pending", "authorized", "captured"].includes(session.status),
  )

  if (
    !cart ||
    !paymentSession ||
    cart.region?.countries?.some(
      (country) => country.iso_2?.toLowerCase() === countryCode,
    ) !== true
  ) {
    return returnToCart()
  }

  await setCartId(cart.id)

  try {
    await placeOrder(cart.id)
  } catch (error) {
    unstable_rethrow(error)
    return returnToCart()
  }

  return NextResponse.redirect(`${origin}${prefix}/cart?error=payment_failed`)
}
