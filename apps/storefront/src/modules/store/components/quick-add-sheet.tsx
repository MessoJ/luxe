"use client"

import type { HttpTypes } from "@medusajs/types"
import { useState } from "react"
import { X } from "lucide-react"
import { Drawer } from "vaul"

import { addToCart, retrieveCart } from "@lib/data/cart"
import { notifyCartUpdated } from "@lib/util/cart-events"
import { isVariantInStock } from "@lib/util/inventory"
import CartSheet from "@modules/cart/components/cart-sheet"

function getVariantLabel(
  variant: HttpTypes.StoreProductVariant,
  product: HttpTypes.StoreProduct,
) {
  const optionMap = new Map(
    (variant.options ?? []).map((option) => [option.option_id, option.value]),
  )
  const values = (product.options ?? [])
    .map((option) => {
      const title = option.title ?? ""
      const value = optionMap.get(option.id)
      if (!value) {
        return null
      }
      if (title.toLowerCase() === "band") {
        const cup = (product.options ?? []).find(
          (candidate) => candidate.title?.toLowerCase() === "cup",
        )
        return `${value}${cup ? (optionMap.get(cup.id) ?? "") : ""}`
      }
      if (title.toLowerCase() === "cup") {
        return null
      }
      return value
    })
    .filter((value): value is string => Boolean(value))
  return (
    Array.from(new Set(values)).join(" · ") || variant.title || "Select size"
  )
}

export type QuickAddSheetProps = {
  countryCode: string
  onOpenChange: (open: boolean) => void
  open: boolean
  product: HttpTypes.StoreProduct
}

export default function QuickAddSheet({
  countryCode,
  onOpenChange,
  open,
  product,
}: QuickAddSheetProps) {
  const [cart, setCart] = useState<HttpTypes.StoreCart | null>(null)
  const [addingVariant, setAddingVariant] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const variants = product.variants ?? []

  const addVariant = async (variant: HttpTypes.StoreProductVariant) => {
    if (!isVariantInStock(variant)) {
      return
    }
    setError(null)
    setAddingVariant(variant.id)
    try {
      await addToCart({
        variantId: variant.id,
        quantity: 1,
        countryCode,
      })
      notifyCartUpdated()
      const updatedCart = await retrieveCart(undefined, undefined, {
        cache: "no-store",
      })
      if (!updatedCart?.items?.length) {
        throw new Error(
          "Your piece was added, but the bag could not be refreshed.",
        )
      }
      setCart(updatedCart)
      onOpenChange(false)
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Your bag was not updated. Try again.",
      )
    } finally {
      setAddingVariant(null)
    }
  }

  return (
    <>
      <Drawer.Root onOpenChange={onOpenChange} open={open}>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-ink/40" />
          <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] rounded-t-sheet bg-surface px-5 pb-[calc(var(--safe-bottom)+20px)] pt-3 shadow-sheet">
            <div className="mx-auto mb-4 h-1 w-10 rounded-pill bg-line-strong/20" />
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <Drawer.Title className="text-[20px] font-bold leading-[26px] text-ink">
                  Choose a size
                </Drawer.Title>
                <Drawer.Description className="mt-1 text-[13px] leading-[18px] text-ink-muted">
                  {product.title}
                </Drawer.Description>
              </div>
              <Drawer.Close asChild>
                <button
                  aria-label="Close size options"
                  autoFocus
                  className="flex size-11 items-center justify-center rounded-pill text-ink focus-visible:outline-2 focus-visible:outline-ink"
                  type="button"
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </Drawer.Close>
            </div>
            {product.metadata?.hygiene_sealed === true ? (
              <p className="mb-3 rounded-tile bg-surface-muted px-3 py-2 text-[13px] leading-[18px] text-ink-muted">
                This item is hygiene sealed. The seal must remain intact for
                eligible returns.
              </p>
            ) : null}
            {error ? (
              <p
                className="mb-3 text-[13px] leading-[18px] text-danger"
                role="alert"
              >
                {error}
              </p>
            ) : null}
            <div className="max-h-[55dvh] space-y-2 overflow-y-auto pb-2">
              {variants.map((variant) => {
                const inStock = isVariantInStock(variant)
                return (
                  <button
                    aria-label={`${getVariantLabel(variant, product)}${inStock ? "" : ", unavailable"}`}
                    className={`flex min-h-12 w-full items-center justify-between rounded-tile border px-4 text-left text-[15px] leading-[22px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${inStock ? "border-line text-ink hover:border-line-strong" : "cursor-not-allowed border-line bg-surface-muted text-ink-faint line-through"}`}
                    disabled={!inStock || addingVariant !== null}
                    key={variant.id}
                    onClick={() => void addVariant(variant)}
                    type="button"
                  >
                    <span>{getVariantLabel(variant, product)}</span>
                    <span className="text-[13px] leading-[18px]">
                      {!inStock
                        ? "Unavailable"
                        : addingVariant === variant.id
                          ? "Adding…"
                          : "Add"}
                    </span>
                  </button>
                )
              })}
            </div>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
      {cart ? <CartSheet cart={cart} onClose={() => setCart(null)} /> : null}
    </>
  )
}
