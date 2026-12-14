"use client"

import type { HttpTypes } from "@medusajs/types"
import { convertToLocale } from "@lib/util/money"
import { Button } from "@modules/common/components/ui"
import DeleteButton from "@modules/common/components/delete-button"
import LineItemOptions from "@modules/common/components/line-item-options"
import LineItemPrice from "@modules/common/components/line-item-price"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Thumbnail from "@modules/products/components/thumbnail"

import { ShoppingBag } from "lucide-react"

export default function CartPreview({
  cart,
  close,
}: {
  cart: HttpTypes.StoreCart | null
  close: () => void
}) {
  const subtotal = cart?.subtotal ?? 0

  return (
    <>
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <h3 className="font-serif text-[18px] font-normal text-ink">
          Your Bag
        </h3>
        <span className="text-[12px] text-ink-muted">
          {cart?.items?.reduce((acc, item) => acc + item.quantity, 0) ?? 0}{" "}
          items
        </span>
      </div>
      {cart?.items?.length ? (
        <>
          <div className="no-scrollbar grid max-h-[380px] grid-cols-1 gap-y-5 overflow-y-auto px-5 py-4">
            {[...cart.items]
              .sort((a, b) => ((a.created_at ?? "") > (b.created_at ?? "") ? -1 : 1))
              .map((item) => (
                <div
                  className="grid grid-cols-[76px_minmax(0,1fr)] gap-x-4"
                  key={item.id}
                  data-testid="cart-item"
                >
                  <LocalizedClientLink
                    href={`/products/${item.product_handle}`}
                    prefetch={false}
                    className="block w-[76px]"
                  >
                    <Thumbnail
                      thumbnail={item.thumbnail}
                      images={item.variant?.product?.images}
                      mediaMetadata={item.product?.metadata}
                      mediaUse="cartThumbnail"
                      size="square"
                    />
                  </LocalizedClientLink>
                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-[14px] font-semibold text-ink">
                          <LocalizedClientLink
                            href={`/products/${item.product_handle}`}
                            prefetch={false}
                            data-testid="product-link"
                            className="hover:underline"
                          >
                            {item.title}
                          </LocalizedClientLink>
                        </h3>
                        <LineItemOptions
                          variant={item.variant}
                          data-testid="cart-item-variant"
                          data-value={item.variant}
                        />
                        <span
                          className="text-[12px] text-ink-muted"
                          data-testid="cart-item-quantity"
                          data-value={item.quantity}
                        >
                          Qty: {item.quantity}
                        </span>
                      </div>
                      <div className="shrink-0 whitespace-nowrap text-right font-medium text-ink">
                        <LineItemPrice
                          item={item}
                          style="tight"
                          currencyCode={cart.currency_code}
                        />
                      </div>
                    </div>
                    <DeleteButton
                      id={item.id}
                      className="mt-1.5 text-[12px] text-ink-muted hover:text-ink"
                      data-testid="cart-item-remove-button"
                    >
                      Remove
                    </DeleteButton>
                  </div>
                </div>
              ))}
          </div>
          <div className="flex flex-col gap-y-3 border-t border-line p-5 text-[13px]">
            <div className="flex items-center justify-between">
              <span className="font-medium text-ink-muted">Subtotal</span>
              <span
                className="text-[16px] font-bold text-ink"
                data-testid="cart-subtotal"
                data-value={subtotal}
              >
                {convertToLocale({
                  amount: subtotal,
                  currency_code: cart.currency_code,
                })}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <LocalizedClientLink href="/cart" passHref prefetch={false}>
                <Button
                  onClick={close}
                  variant="secondary"
                  className="min-h-11 w-full rounded-pill border border-line bg-surface text-ink hover:border-line-strong"
                  data-testid="go-to-cart-button"
                >
                  View bag
                </Button>
              </LocalizedClientLink>
              <LocalizedClientLink href="/checkout" passHref prefetch={false}>
                <Button
                  onClick={close}
                  className="min-h-11 w-full rounded-pill border-0 bg-ink text-ink-inverse hover:bg-ink/90"
                >
                  Checkout
                </Button>
              </LocalizedClientLink>
            </div>
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center justify-center gap-y-4 px-6 py-10 text-center">
          <div className="flex size-12 items-center justify-center rounded-pill border border-line bg-surface-muted text-ink">
            <ShoppingBag size={20} aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <p className="text-[15px] font-medium text-ink">
              Your shopping bag is empty.
            </p>
            <p className="text-[12px] text-ink-muted">
              Explore our curated innerwear, lingerie, and sleepwear.
            </p>
          </div>
          <LocalizedClientLink href="/store" prefetch={false}>
            <span className="sr-only">Go to all products page</span>
            <Button
              onClick={close}
              className="min-h-10 rounded-pill border-0 bg-ink px-6 text-[13px] font-medium text-ink-inverse"
            >
              Explore products
            </Button>
          </LocalizedClientLink>
        </div>
      )}
    </>
  )
}
