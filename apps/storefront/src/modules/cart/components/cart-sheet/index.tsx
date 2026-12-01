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
import { CART_UPDATED_EVENT } from "@lib/util/cart-events"
import { useEffect, useState } from "react"

const CartSheet = ({
  cart,
  onClose,
}: {
  cart: HttpTypes.StoreCart | null
  onClose?: () => void
}) => {
  const router = useRouter()
  const countryCode = useParams().countryCode as string
  const [currentCart, setCurrentCart] = useState(cart)
  const [refreshError, setRefreshError] = useState(false)
  const [isMobile, setIsMobile] = useState(false)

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

  if (!currentCart?.items?.length) {
    return null
  }

  const closeSheet = (open: boolean) => {
    if (!open && isMobile) {
      if (onClose) {
        onClose()
      } else {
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

  return (
    <Drawer.Root open={isMobile} onOpenChange={closeSheet}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-ink/40 md:hidden" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 flex h-[85dvh] max-h-[85dvh] flex-col rounded-t-sheet bg-surface px-4 pb-[calc(var(--safe-bottom)+16px)] pt-3 shadow-sheet md:hidden">
          <div className="mx-auto mb-4 h-1 w-10 rounded-pill bg-line-strong/20" />
          <div className="mb-4 flex items-center justify-between">
            <div>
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
                className="flex size-10 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              >
                <X aria-hidden="true" size={20} />
              </button>
            </Drawer.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {currentCart.items.map((item) => (
              <Item
                key={item.id}
                item={item}
                currencyCode={currentCart.currency_code}
                type="sheet"
              />
            ))}
            {refreshError ? (
              <p
                className="py-2 text-[13px] leading-[18px] text-danger"
                role="alert"
              >
                Your bag could not refresh. Try reloading this page.
              </p>
            ) : null}
          </div>
          <Divider className="my-4" />
          <div className="shrink-0">
            <Heading level="h2" className="sr-only">
              Bag total
            </Heading>
            <CartTotals totals={currentCart} />
            <LocalizedClientLink
              href={`/checkout?step=${checkoutStep}`}
              className="mt-4 flex min-h-12 w-full items-center justify-center rounded-pill bg-ink text-[15px] font-semibold text-white"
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
