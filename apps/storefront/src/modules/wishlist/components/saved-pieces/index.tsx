"use client"

import type { HttpTypes } from "@medusajs/types"
import Image from "next/image"
import { useEffect, useState } from "react"
import { Heart } from "lucide-react"

import { removeWishlistItem, type WishlistItem } from "@lib/data/wishlist"
import { listProductsByIds } from "@lib/data/products"
import { getStoreImageUrl } from "@lib/util/get-store-image-url"
import { BLUR_PLACEHOLDER } from "@lib/util/image-blur"
import { getProductPrice } from "@lib/util/get-product-price"
import { convertToLocale } from "@lib/util/money"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

const STORAGE_KEY = "luxe.wishlist.v1"

export default function SavedPieces({
  countryCode,
  currencyCode,
  initialWishlist,
  isLoggedIn,
}: {
  countryCode: string
  currencyCode: string
  initialWishlist: WishlistItem[]
  isLoggedIn: boolean
}) {
  const [wishlist, setWishlist] = useState(initialWishlist)
  const [products, setProducts] = useState<HttpTypes.StoreProduct[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(isLoggedIn)

  useEffect(() => {
    if (isLoggedIn) {
      setWishlist(initialWishlist)
      setLoaded(true)
      return
    }

    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]") as unknown
      if (!Array.isArray(saved) || saved.some((id) => typeof id !== "string")) {
        throw new Error("Saved pieces could not be read.")
      }
      setWishlist(
        (saved as string[]).map((product_id) => ({
          id: product_id,
          product_id,
          variant_id: null,
        })),
      )
      setLoaded(true)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Saved pieces could not be read.")
      setLoaded(true)
    }
  }, [initialWishlist, isLoggedIn])

  useEffect(() => {
    let active = true
    const ids = wishlist.map((item) => item.product_id)
    if (!ids.length) {
      setProducts([])
      return
    }
    void listProductsByIds({ countryCode, productIds: ids })
      .then((result) => {
        if (active) {
          setProducts(result)
        }
      })
      .catch((caught: unknown) => {
        if (active) {
          setError(caught instanceof Error ? caught.message : "Saved pieces could not be loaded.")
        }
      })
    return () => {
      active = false
    }
  }, [countryCode, wishlist])

  const remove = async (item: WishlistItem) => {
    setError(null)
    try {
      if (isLoggedIn) {
        await removeWishlistItem(item.id)
      } else {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify(
            wishlist
              .filter((entry) => entry.product_id !== item.product_id)
              .map((entry) => entry.product_id),
          ),
        )
      }
      setWishlist((previous) =>
        previous.filter((entry) => entry.product_id !== item.product_id),
      )
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "This piece could not be removed.")
    }
  }

  return (
    <div
      className="content-container pb-[calc(var(--dock-height)+var(--safe-bottom)+16px)] pt-6 md:pb-12 md:pt-10"
      data-testid="saved-pieces"
    >
      <h1 className="text-[28px] font-bold leading-8 text-ink">Saved pieces</h1>
      {error ? (
        <p className="mt-4 text-[13px] leading-[18px] text-danger" role="alert">
          {error}
        </p>
      ) : null}
      {!loaded || (wishlist.length > 0 && products.length < wishlist.length) ? (
        <div aria-label="Loading saved pieces" className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-6">
          {Array.from({ length: 2 }, (_, index) => (
            <div className="animate-pulse" key={index}>
              <div className="aspect-[4/5] rounded-card bg-surface-muted" />
              <div className="mt-3 h-4 rounded-pill bg-surface-muted" />
            </div>
          ))}
        </div>
      ) : !wishlist.length ? (
        <div className="py-16 text-center">
          <p className="text-[15px] leading-[22px] text-ink">
            You haven’t saved any pieces yet.
          </p>
          <LocalizedClientLink
            className="mt-4 inline-flex min-h-11 items-center rounded-pill bg-ink px-5 text-[13px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            href="/store"
          >
            Browse the collection
          </LocalizedClientLink>
        </div>
      ) : (
        <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-7 md:grid-cols-3 md:gap-x-6 md:gap-y-10">
          {wishlist.map((item) => {
            const product = products.find((candidate) => candidate.id === item.product_id)
            if (!product) {
              return null
            }
            const { cheapestPrice } = getProductPrice({ product })
            return (
              <li className="min-w-0" key={item.id}>
                <article className="relative">
                  <LocalizedClientLink
                    aria-label={`View ${product.title}`}
                    className="relative block aspect-[4/5] overflow-hidden rounded-card bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                    href={`/products/${product.handle}`}
                  >
                    {product.thumbnail ? (
                      <Image
                        alt={product.title ?? ""}
                        blurDataURL={BLUR_PLACEHOLDER}
                        className="object-cover"
                        fill
                        placeholder="blur"
                        sizes="(max-width: 767px) 48vw, 30vw"
                        src={getStoreImageUrl(product.thumbnail)}
                      />
                    ) : null}
                  </LocalizedClientLink>
                  <button
                    aria-label={`Remove ${product.title} from wishlist`}
                    className="absolute right-3 top-3 flex size-11 items-center justify-center rounded-pill bg-surface/90 text-accent focus-visible:outline-2 focus-visible:outline-ink"
                    onClick={() => void remove(item)}
                    type="button"
                  >
                    <Heart aria-hidden="true" className="fill-accent" size={19} />
                  </button>
                  <h2 className="mt-3 line-clamp-2 text-[15px] leading-[22px] text-ink">
                    {product.title}
                  </h2>
                  {cheapestPrice ? (
                    <p className="mt-1 text-[15px] font-bold leading-[22px] text-ink">
                      {convertToLocale({
                        amount: cheapestPrice.calculated_price_number,
                        currency_code: currencyCode,
                      })}
                    </p>
                  ) : null}
                </article>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
