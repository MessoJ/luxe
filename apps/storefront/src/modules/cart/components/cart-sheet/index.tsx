"use client"

import { HttpTypes } from "@medusajs/types"
import CartTotals from "@modules/common/components/cart-totals"
import Divider from "@modules/common/components/divider"
import Item from "@modules/cart/components/item"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Heading } from "@modules/common/components/ui"
import { Drawer } from "vaul"
import { useParams, useRouter } from "next/navigation"
import { X } from "lucide-react"
import { retrieveCart } from "@lib/data/cart"
import {
  listCartSuggestions,
  type CartCategorySuggestion,
  type CartLookSuggestion,
} from "@lib/data/looks"
import {
  getStoreShippingPolicy,
  type StoreShippingPolicy,
} from "@lib/data/shipping-policy"
import {
  getStorefrontSettings,
  type StorefrontSettings,
} from "@lib/data/storefront-settings"
import { CART_UPDATED_EVENT } from "@lib/util/cart-events"
import StoreMediaImage from "@modules/common/components/store-media-image"
import { useEffect, useMemo, useState } from "react"
import { convertToLocale } from "@lib/util/money"

const CartSheet = ({
  cart,
  onClose,
  openOnDesktop = false,
}: {
  cart: HttpTypes.StoreCart | null
  onClose?: () => void
  openOnDesktop?: boolean
}) => {
  const router = useRouter()
  const countryCode = useParams().countryCode as string
  const [currentCart, setCurrentCart] = useState(cart)
  const [refreshError, setRefreshError] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [shippingPolicy, setShippingPolicy] =
    useState<StoreShippingPolicy | null>(null)
  const [storefrontSettings, setStorefrontSettings] =
    useState<StorefrontSettings | null>(null)
  const [shippingPolicyError, setShippingPolicyError] = useState(false)
  const [recommendationState, setRecommendationState] = useState<{
    key: string
    looks: CartLookSuggestion[]
    categoryProducts: CartCategorySuggestion[]
  } | null>(null)
  const [suggestionsErrorKey, setSuggestionsErrorKey] = useState<string | null>(
    null
  )

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 767px)")
    const updateViewport = () => setIsMobile(mediaQuery.matches)

    updateViewport()
    mediaQuery.addEventListener("change", updateViewport)
    return () => mediaQuery.removeEventListener("change", updateViewport)
  }, [])

  useEffect(() => {
    const refresh = async () => {
      try {
        setCurrentCart(await retrieveCart())
        setRefreshError(false)
      } catch {
        setRefreshError(true)
      }
    }

    window.addEventListener(CART_UPDATED_EVENT, refresh)
    return () => window.removeEventListener(CART_UPDATED_EVENT, refresh)
  }, [])

  const cartId = currentCart?.id

  useEffect(() => {
    if (!cartId) {
      return
    }

    let active = true
    Promise.all([getStoreShippingPolicy(), getStorefrontSettings()])
      .then(([policy, settings]) => {
        if (active) {
          setShippingPolicy(policy)
          setStorefrontSettings(settings)
          setShippingPolicyError(false)
        }
      })
      .catch(() => {
        if (active) {
          setShippingPolicyError(true)
        }
      })

    return () => {
      active = false
    }
  }, [cartId])

  const cartProductIds = useMemo(
    () =>
      Array.from(
        new Set(
          (currentCart?.items ?? []).flatMap((item) =>
            item.product_id ? [item.product_id] : []
          )
        )
      ),
    [currentCart?.items]
  )
  const cartProductIdsKey = cartProductIds.join("|")

  useEffect(() => {
    if (!cartProductIdsKey) {
      return
    }

    let active = true
    listCartSuggestions({
      countryCode,
      productIds: cartProductIdsKey.split("|"),
    })
      .then((suggestions) => {
        if (active) {
          setRecommendationState({
            key: cartProductIdsKey,
            looks: suggestions.looks,
            categoryProducts: suggestions.categoryProducts,
          })
          setSuggestionsErrorKey(null)
        }
      })
      .catch(() => {
        if (active) {
          setSuggestionsErrorKey(cartProductIdsKey)
        }
      })

    return () => {
      active = false
    }
  }, [cartProductIdsKey, countryCode])

  if (!currentCart?.items?.length) {
    return null
  }

  const lookSuggestions =
    recommendationState?.key === cartProductIdsKey
      ? recommendationState.looks
      : []
  const categorySuggestions =
    recommendationState?.key === cartProductIdsKey
      ? recommendationState.categoryProducts
      : []
  const suggestionsError = suggestionsErrorKey === cartProductIdsKey

  const closeSheet = (open: boolean) => {
    if (!open) {
      if (onClose) {
        onClose()
      } else if (isMobile) {
        router.push(`/${countryCode}/store`)
      }
    }
  }

  const checkoutStep =
    !currentCart.shipping_address?.address_1 || !currentCart.email
      ? "address"
      : currentCart.shipping_methods?.length
        ? "payment"
        : "delivery"
  const selectedMethodName = currentCart.shipping_methods?.[0]?.name
  const selectedMethod = shippingPolicy?.methods.find(
    (method) => method.name === selectedMethodName
  )
  const hasSelectedMethod = !!selectedMethodName
  const methodCanUseFreeDelivery =
    !hasSelectedMethod || selectedMethod?.free_shipping_eligible === true
  const cartItemTotal = Number(currentCart.item_total)
  const itemTotal =
    Number.isFinite(cartItemTotal) && cartItemTotal >= 0
      ? cartItemTotal
      : null
  const canShowFreeDelivery =
    !!storefrontSettings &&
    !!shippingPolicy &&
    !!currentCart.currency_code &&
    itemTotal !== null &&
    methodCanUseFreeDelivery
  const amountAway =
    canShowFreeDelivery && storefrontSettings
      ? Math.max(
          0,
        storefrontSettings.free_delivery_threshold.amount - itemTotal
        )
      : null
  const progress =
    canShowFreeDelivery && storefrontSettings && itemTotal !== null
      ? Math.min(
          100,
        (itemTotal / storefrontSettings.free_delivery_threshold.amount) *
            100
        )
      : 0
  const amountAwayLabel =
    amountAway !== null && currentCart.currency_code
      ? convertToLocale({
          amount: amountAway,
          currency_code: currentCart.currency_code,
          maximumFractionDigits: 0,
        })
      : null
  const deliveryProgressText =
    amountAway !== null && storefrontSettings
        ? amountAway > 0
          ? storefrontSettings.delivery_progress_wording.below_threshold.replace(
              "{amount}",
              amountAwayLabel ?? ""
            )
          : storefrontSettings.delivery_progress_wording.reached_threshold
        : null

  return (
    <Drawer.Root
      open={isMobile || openOnDesktop}
      onOpenChange={closeSheet}
      direction={isMobile ? "bottom" : "right"}
    >
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-ink/40" />
        <Drawer.Content
          data-testid="cart-sheet"
          className={
            isMobile
              ? "fixed inset-x-0 bottom-0 z-50 flex h-[85dvh] max-h-[85dvh] w-full max-w-full flex-col overflow-hidden rounded-t-sheet bg-surface px-4 pb-[calc(var(--safe-bottom)+16px)] pt-3 shadow-sheet"
              : "fixed inset-y-0 right-0 z-50 flex h-dvh w-[min(460px,100vw)] max-w-full flex-col overflow-hidden rounded-l-sheet border-l border-line bg-surface px-6 py-6 text-ink shadow-sheet"
          }
        >
          {isMobile ? (
            <div className="mx-auto mb-3 h-1 w-10 shrink-0 rounded-pill bg-line-strong/20" />
          ) : null}
          <div className="mb-3 flex shrink-0 items-center justify-between gap-3">
            <div className="min-w-0">
              <Drawer.Title className="text-[20px] font-bold leading-[26px] text-ink">
                Your bag
              </Drawer.Title>
              <Drawer.Description className="text-[13px] leading-[18px] text-ink-muted">
                Review your pieces and sizes before checkout.
              </Drawer.Description>
            </div>
            <Drawer.Close asChild>
              <button
                type="button"
                aria-label="Close bag"
                onClick={() => closeSheet(false)}
                className="flex size-10 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              >
                <X aria-hidden="true" size={20} />
              </button>
            </Drawer.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden pr-0.5">
            {canShowFreeDelivery &&
            amountAway !== null &&
            deliveryProgressText ? (
              <div className="mb-3 rounded-card bg-surface-muted p-3">
                <p className="text-[13px] leading-[18px] text-ink">
                  {deliveryProgressText}
                </p>
                <div
                  role="progressbar"
                  data-testid="free-delivery-progress"
                  aria-label="Free standard delivery progress"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(progress)}
                  className="mt-2 h-1.5 overflow-hidden rounded-pill bg-line"
                >
                  <div
                    className="h-full rounded-pill bg-ink"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            ) : null}
            {shippingPolicyError ? (
              <p className="mb-3 text-[13px] leading-[18px] text-danger" role="alert">
                Delivery details are unavailable right now.
              </p>
            ) : null}
            {hasSelectedMethod && !selectedMethod && shippingPolicy ? (
              <p className="mb-3 text-[13px] leading-[18px] text-danger" role="alert">
                The selected delivery estimate is unavailable.
              </p>
            ) : null}
            <div className="divide-y divide-line">
              {currentCart.items.map((item) => (
                <Item
                  key={item.id}
                  item={item}
                  currencyCode={currentCart.currency_code}
                  type="sheet"
                />
              ))}
            </div>
            {refreshError ? (
              <p
                className="py-2 text-[13px] leading-[18px] text-danger"
                role="alert"
              >
                Your bag could not refresh. Try reloading this page.
              </p>
            ) : null}
            {lookSuggestions.length || categorySuggestions.length ? (
              <section
                aria-label="Product suggestions"
                className="mt-2 min-w-0 space-y-4 border-t border-line py-4"
              >
                {lookSuggestions.map((look) => (
                  <div key={look.id} className="min-w-0">
                    <div className="mb-2 flex items-baseline justify-between gap-3">
                      <h2 className="text-[15px] font-semibold leading-[22px] text-ink">
                        Complete the look
                      </h2>
                      <span className="shrink-0 text-[13px] leading-[18px] text-ink-muted">
                        {convertToLocale({
                          amount: look.bundle_price_kes,
                          currency_code: currentCart.currency_code,
                        })}
                      </span>
                    </div>
                    <div className="no-scrollbar flex gap-3 overflow-x-auto">
                      {look.pieces.map((piece) => (
                        <LocalizedClientLink
                          key={piece.look_item_id}
                          href={`/products/${piece.handle}`}
                          className="flex min-w-0 flex-[0_0_78%] items-center gap-3 rounded-tile bg-surface-muted p-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                        >
                          <div className="relative size-14 shrink-0">
                            <StoreMediaImage
                              metadata={piece.metadata}
                              originalUrl={piece.thumbnail}
                              use="cartThumbnail"
                              alt={piece.title}
                              className="size-full rounded-tile object-cover"
                            />
                          </div>
                          <span className="min-w-0">
                            <span className="block truncate text-[13px] font-semibold leading-[18px] text-ink">
                              {piece.label}
                            </span>
                            <span className="block truncate text-[13px] leading-[18px] text-ink-muted">
                              {piece.price}
                            </span>
                          </span>
                        </LocalizedClientLink>
                      ))}
                    </div>
                  </div>
                ))}
                {categorySuggestions.length ? (
                  <div className="min-w-0">
                    <h2 className="mb-2 text-[15px] font-semibold leading-[22px] text-ink">
                      You may also like
                    </h2>
                    <div className="no-scrollbar flex gap-3 overflow-x-auto">
                      {categorySuggestions.map((product) => (
                        <LocalizedClientLink
                          key={product.id}
                          href={`/products/${product.handle}`}
                          className="flex min-w-0 flex-[0_0_78%] items-center gap-3 rounded-tile bg-surface-muted p-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                        >
                          <div className="relative size-14 shrink-0">
                            <StoreMediaImage
                              metadata={product.metadata}
                              originalUrl={product.thumbnail}
                              use="cartThumbnail"
                              alt={product.title}
                              className="size-full rounded-tile object-cover"
                            />
                          </div>
                          <span className="min-w-0">
                            <span className="block truncate text-[13px] font-semibold leading-[18px] text-ink">
                              {product.title}
                            </span>
                            <span className="block truncate text-[13px] leading-[18px] text-ink-muted">
                              {product.price}
                            </span>
                          </span>
                        </LocalizedClientLink>
                      ))}
                    </div>
                  </div>
                ) : null}
              </section>
            ) : null}
            {suggestionsError ? (
              <p className="mb-3 text-[13px] leading-[18px] text-danger" role="alert">
                Product suggestions could not be loaded.
              </p>
            ) : null}
            {selectedMethod ? (
              <p
                data-testid="arrival-estimate"
                className="mt-2 text-[13px] leading-[18px] text-ink-muted"
              >
                Arrival estimate: {selectedMethod.delivery_estimate}. Order by{" "}
                {selectedMethod.cutoff}.
              </p>
            ) : null}
            <p
              data-testid="shipping-calculated-note"
              className="mt-2 pb-2 text-[13px] leading-[18px] text-ink-muted"
            >
              Shipping calculated at checkout.
            </p>
          </div>
          <Divider className="my-3 shrink-0" />
          <div className="shrink-0">
            <Heading level="h2" className="sr-only">
              Bag total
            </Heading>
            <CartTotals totals={currentCart} />
            <LocalizedClientLink
              href={`/checkout?step=${checkoutStep}`}
              className="mt-3 flex min-h-12 w-full items-center justify-center rounded-pill bg-ink text-[15px] font-semibold text-white"
            >
              Go to checkout
            </LocalizedClientLink>
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}

export default CartSheet
