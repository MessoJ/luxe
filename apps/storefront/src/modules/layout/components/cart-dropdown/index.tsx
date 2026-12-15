"use client"

import {
  Popover,
  PopoverPanel,
  Transition,
} from "@headlessui/react"
import dynamic from "next/dynamic"
import { retrieveCart } from "@lib/data/cart"
import { CART_UPDATED_EVENT } from "@lib/util/cart-events"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Fragment, useEffect, useState } from "react"
import { ShoppingBag, AlertCircle } from "lucide-react"

const CartPreview = dynamic(() => import("./cart-preview"), {
  ssr: false,
  loading: () => (
    <p className="p-6 text-center text-small-regular text-ui-fg-muted" role="status">
      Loading your bag…
    </p>
  ),
})

const countItems = (cart?: HttpTypes.StoreCart | null) =>
  cart?.items?.reduce((acc, item) => acc + item.quantity, 0) || 0

const CartDropdown = ({
  cart: serverCart,
  variant = "default",
}: {
  cart?: HttpTypes.StoreCart | null
  variant?: "default" | "dock"
}) => {
  // Statically rendered pages can't read the cart cookie, so the cart is loaded in the browser.
  const [clientCart, setClientCart] = useState<HttpTypes.StoreCart | null>(
    serverCart ?? null,
  )
  const [refreshError, setRefreshError] = useState(false)
  const cartState = clientCart ?? serverCart
  const [cartDropdownOpen, setCartDropdownOpen] = useState(false)

  const open = () => setCartDropdownOpen(true)
  const close = () => setCartDropdownOpen(false)

  const totalItems = countItems(cartState)

  useEffect(() => {
    const load = () =>
      retrieveCart()
        .then((cart) => {
          setClientCart(cart)
          setRefreshError(false)
        })
        .catch(() => setRefreshError(true))

    load()
    window.addEventListener(CART_UPDATED_EVENT, load)
    return () => window.removeEventListener(CART_UPDATED_EVENT, load)
  }, [])

  const openAndCancel = () => {
    open()
  }

  return (
    <div
      className="h-full z-50"
      onMouseEnter={openAndCancel}
      onMouseLeave={close}
    >
      <Popover className="relative h-full">
        {variant === "dock" ? (
          <LocalizedClientLink
            href="/cart"
            prefetch={false}
            aria-label={`Bag${totalItems ? `, ${totalItems} items` : ""}`}
            data-testid="nav-cart-link"
            className="relative flex h-full w-full items-center justify-center rounded-pill text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            <ShoppingBag size={21} aria-hidden="true" />
            {totalItems > 0 ? (
              <span
                className="absolute -right-0.5 -top-0.5 flex min-h-5 min-w-5 items-center justify-center rounded-pill bg-accent px-1 text-[10px] font-semibold leading-4 text-ink-inverse"
                data-testid="cart-count-badge"
                aria-hidden="true"
              >
                {totalItems}
              </span>
            ) : null}
          </LocalizedClientLink>
        ) : (
          <div className="flex h-full items-center">
            <LocalizedClientLink
              className="relative inline-flex items-center gap-2 rounded-pill px-2 py-1.5 text-current transition-colors hover:bg-white/10"
              href="/cart"
              prefetch={false}
              data-testid="nav-cart-link"
              aria-label={`Bag (${totalItems})`}
            >
              <ShoppingBag size={18} aria-hidden="true" />
              <span className="text-[12px] font-medium">{`Bag (${totalItems})`}</span>
            </LocalizedClientLink>
          </div>
        )}
        <Transition
          show={cartDropdownOpen}
          as={Fragment}
          enter="transition ease-out duration-200"
          enterFrom="opacity-0 translate-y-1"
          enterTo="opacity-100 translate-y-0"
          leave="transition ease-in duration-150"
          leaveFrom="opacity-100 translate-y-0"
          leaveTo="opacity-0 translate-y-1"
        >
          <PopoverPanel
            static
            className="hidden md:block absolute top-[calc(100%+10px)] right-0 w-[min(420px,calc(100vw-2rem))] origin-top-right rounded-card border border-line bg-surface text-ink shadow-sheet"
            data-testid="nav-cart-dropdown"
          >
            {cartDropdownOpen ? (
              <CartPreview cart={cartState ?? null} close={close} />
            ) : null}
          </PopoverPanel>
        </Transition>
      </Popover>
      {refreshError ? (
        <p
          className="absolute right-4 top-full z-50 mt-2 flex items-center gap-1.5 rounded-tile border border-danger/30 bg-surface px-3 py-2 text-xs text-danger shadow-card"
          role="alert"
        >
          <AlertCircle size={14} aria-hidden="true" className="shrink-0" />
          <span>Bag count couldn&apos;t refresh. Open your bag to check.</span>
        </p>
      ) : null}
    </div>
  )
}

export default CartDropdown
