"use client"

import type { HttpTypes } from "@medusajs/types"
import {
  parseAsArrayOf,
  parseAsInteger,
  parseAsString,
  useQueryState,
  useQueryStates,
} from "nuqs"
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import {
  Heart,
  LayoutGrid,
  List,
  Plus,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from "lucide-react"
import { Popover, PopoverButton, PopoverPanel } from "@headlessui/react"
import {
  addWishlistItem,
  removeWishlistItem,
  type WishlistItem,
} from "@lib/data/wishlist"
import { listProductsByIds } from "@lib/data/products"
import { getReviewSummaries, type ReviewSummary } from "@lib/data/reviews"
import {
  indexedCurrency,
  priceAttribute,
  searchProducts,
  type ProductSearchFacet,
  type ProductSearchHit,
  type ProductSearchRequest,
  type ProductSearchResult,
} from "@lib/search-client"
import { useOnline } from "@lib/hooks/use-online"
import { convertToLocale } from "@lib/util/money"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import StoreMediaImage from "@modules/common/components/store-media-image"

const GUEST_WISHLIST_KEY = "luxe.wishlist.v1"

function parseGuestWishlist(value: unknown): string[] {
  if (!Array.isArray(value) || value.length > 500) {
    throw new Error("Saved items could not be read.")
  }

  const productIds: string[] = []
  for (const productId of value) {
    if (typeof productId !== "string" || productId.length < 1) {
      throw new Error("Saved items could not be read.")
    }
    productIds.push(productId)
  }
  return productIds
}

type CatalogHit = {
  objectID: string
  title?: string | null
  handle?: string | null
  thumbnail?: string | null
  category?: string[]
  size_values?: string[]
  color_values?: string[]
  [key: string]: unknown
}

type CatalogProduct = HttpTypes.StoreProduct
type SearchStatus = "loading" | "idle" | "error"

const catalogSortOptions = [
  { value: "featured", label: "Featured" },
  { value: "latest", label: "Latest" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
]

type CatalogUrlState = {
  size: string[]
  color: string[]
  category: string[]
  sort: string
  min: number | null
  max: number | null
  view: string
}

const sortUrlValues = {
  featured: "featured",
  latest: "latest",
  price_asc: "price_asc",
  price_desc: "price_desc",
} as const

function useCatalogUrlState() {
  return useQueryStates(
    {
      size: parseAsArrayOf(parseAsString).withDefault([]),
      color: parseAsArrayOf(parseAsString).withDefault([]),
      category: parseAsArrayOf(parseAsString).withDefault([]),
      sort: parseAsString.withDefault("featured"),
      min: parseAsInteger,
      max: parseAsInteger,
      view: parseAsString.withDefault("grid"),
    },
    { history: "push", shallow: true },
  )
}

function toCatalogHit(hit: ProductSearchHit): CatalogHit {
  return { ...hit.document, objectID: hit.id }
}

function getValueFacetItems(
  result: ProductSearchResult | null,
  field: string,
): { label: string; value: string; count: number }[] {
  const facet = result?.facets?.[field]
  if (!facet || facet.type !== "value") {
    return []
  }
  return facet.values
    .map(({ value, count }) => ({ label: value, value, count }))
    .sort((left, right) => left.label.localeCompare(right.label))
}

function useCatalogSearch({
  currencyCode,
  query,
  urlState,
}: {
  currencyCode: string
  query: string
  urlState: CatalogUrlState
}) {
  const [searchState, setSearchState] = useState<{
    requestKey: string
    retryVersion: number
    result: ProductSearchResult | null
    status: SearchStatus
    error: Error | null
  }>({
    requestKey: "",
    retryVersion: -1,
    result: null,
    status: "loading",
    error: null,
  })
  const [retryVersion, setRetryVersion] = useState(0)
  const minPriceField = priceAttribute("min_price", currencyCode)
  const conditions: Record<string, unknown>[] = [
    ...urlState.size.map((value) => ({
      size_values: { $contains: value },
    })),
    ...urlState.color.map((value) => ({
      color_values: { $contains: value },
    })),
    ...urlState.category.map((value) => ({
      category: { $contains: value },
    })),
  ]
  const priceFilter: Record<string, number> = {}
  if (urlState.min !== null) {
    priceFilter.$gte = urlState.min
  }
  if (urlState.max !== null) {
    priceFilter.$lte = urlState.max
  }
  if (Object.keys(priceFilter).length) {
    conditions.push({ [minPriceField]: priceFilter })
  }
  const filters = conditions.length ? { $and: conditions } : {}
  const order =
    urlState.sort === "latest"
      ? { created_at: "DESC" as const }
      : urlState.sort === "price_asc"
        ? { [minPriceField]: "ASC" as const }
        : urlState.sort === "price_desc"
          ? { [minPriceField]: "DESC" as const }
          : undefined
  const requestKey = JSON.stringify({
    query,
    take: 100,
    filters,
    order,
    facets: [
      { field: "size_values", type: "value", limit: 100, sort: "alpha" },
      { field: "color_values", type: "value", limit: 100, sort: "alpha" },
      { field: "category", type: "value", limit: 100, sort: "alpha" },
      { field: minPriceField, type: "stats" },
    ],
    disjunctiveFacets: true,
  })
  const currentSearch =
    searchState.requestKey === requestKey &&
    searchState.retryVersion === retryVersion
      ? searchState
      : {
          result: null,
          status: "loading" as const,
          error: null,
        }

  useEffect(() => {
    let active = true
    const request: ProductSearchRequest = JSON.parse(requestKey)
    void searchProducts(request)
      .then((nextResult) => {
        if (active) {
          setSearchState({
            requestKey,
            retryVersion,
            result: nextResult,
            status: "idle",
            error: null,
          })
        }
      })
      .catch((caught: unknown) => {
        if (active) {
          setSearchState({
            requestKey,
            retryVersion,
            result: null,
            status: "error",
            error:
              caught instanceof Error
                ? caught
                : new Error("Catalog search is unavailable."),
          })
        }
      })

    return () => {
      active = false
    }
  }, [requestKey, retryVersion])

  const result = currentSearch.result
  const priceFacet = result?.facets?.[minPriceField]
  return {
    error: currentSearch.error,
    items: result?.hits.map(toCatalogHit) ?? [],
    nbHits: result?.metadata.count ?? result?.hits.length ?? 0,
    priceRange: priceFacet?.type === "stats" ? priceFacet : undefined,
    refresh: () => setRetryVersion((version) => version + 1),
    result,
    status: currentSearch.status,
  }
}

function FacetPill({
  items,
  label,
  urlKey,
  urlState,
  setUrlState,
}: {
  items: { label: string; value: string; count: number }[]
  label: string
  urlKey: "size" | "color" | "category"
  urlState: CatalogUrlState
  setUrlState: (state: Partial<CatalogUrlState>) => void
}) {
  const selected = urlState[urlKey]
  const availableItems = new Map(items.map((item) => [item.value, item]))
  for (const value of selected) {
    if (!availableItems.has(value)) {
      availableItems.set(value, { label: value, value, count: 0 })
    }
  }
  const options = Array.from(availableItems.values())
  if (!options.length) {
    return null
  }
  const selectedCount = selected.length

  return (
    <Popover className="shrink-0">
      <PopoverButton
        className={`flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-pill border px-4 text-[13px] leading-[18px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${selectedCount ? "border-line-strong bg-surface text-ink" : "border-line bg-surface text-ink"}`}
        type="button"
      >
        {label}
        {selectedCount ? (
          <span className="flex size-5 items-center justify-center rounded-pill bg-ink text-[11px] leading-none text-white">
            {selectedCount}
          </span>
        ) : null}
      </PopoverButton>
      <PopoverPanel
        anchor={{ to: "bottom start", gap: 8, padding: 8 }}
        className="z-50 max-h-72 min-w-56 overflow-y-auto rounded-card border border-line bg-surface p-3 shadow-dock"
        data-testid={`catalog-filter-${urlKey}-options`}
        portal
      >
        <ul className="space-y-1">
          {options.map((item) => {
            const isSelected = selected.includes(item.value)
            return (
            <li key={item.value}>
              <button
                aria-pressed={isSelected}
                className={`flex min-h-11 w-full items-center justify-between gap-4 rounded-tile px-3 text-left text-[13px] leading-[18px] focus-visible:outline-2 focus-visible:outline-ink ${isSelected ? "bg-surface-muted text-ink" : "text-ink-muted hover:bg-surface-muted"}`}
                onClick={() => {
                  const next = new Set(selected)
                  if (next.has(item.label)) {
                    next.delete(item.label)
                  } else {
                    next.add(item.label)
                  }
                  setUrlState({ [urlKey]: Array.from(next) })
                }}
                type="button"
              >
                <span className="min-w-0 break-words">{item.label}</span>
                <span className="shrink-0 text-ink-muted">{item.count}</span>
              </button>
            </li>
            )
          })}
        </ul>
      </PopoverPanel>
    </Popover>
  )
}

function SortPill({
  urlState,
  setUrlState,
}: {
  urlState: CatalogUrlState
  setUrlState: (state: Partial<CatalogUrlState>) => void
}) {
  const items = catalogSortOptions
  const currentRefinement =
    sortUrlValues[urlState.sort as keyof typeof sortUrlValues] ?? "featured"

  return (
    <Popover className="shrink-0">
      <PopoverButton
        className="flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-pill border border-line bg-surface px-4 text-[13px] leading-[18px] text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        type="button"
      >
        Sort
      </PopoverButton>
      <PopoverPanel
        anchor={{ to: "bottom start", gap: 8, padding: 8 }}
        className="z-50 min-w-52 rounded-card border border-line bg-surface p-2 shadow-dock"
        data-testid="catalog-sort-options"
        portal
      >
        {items.map((item) => (
          <button
            aria-pressed={currentRefinement === item.value}
            className="flex min-h-11 w-full items-center rounded-tile px-3 text-left text-[13px] leading-[18px] text-ink hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-ink"
            key={item.value}
            onClick={() => {
              setUrlState({ sort: item.value })
            }}
            type="button"
          >
            {item.label}
          </button>
        ))}
      </PopoverPanel>
    </Popover>
  )
}

function PricePill({
  currencyCode,
  priceRange,
  urlState,
  setUrlState,
}: {
  currencyCode: string
  priceRange?: Extract<ProductSearchFacet, { type: "stats" }>
  urlState: CatalogUrlState
  setUrlState: (state: Partial<CatalogUrlState>) => void
}) {
  const min = Math.floor(priceRange?.min ?? 0)
  const max = Math.ceil(priceRange?.max ?? 0)
  const currentMin = urlState.min ?? min
  const currentMax = urlState.max ?? max
  const [values, setValues] = useState({
    min: String(currentMin),
    max: String(currentMax),
  })
  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setValues({ min: String(currentMin), max: String(currentMax) })
    }, 0)
    return () => window.clearTimeout(timeout)
  }, [currentMin, currentMax])
  const apply = () => {
    const lower = Number(values.min)
    const upper = Number(values.max)
    if (
      !Number.isFinite(lower) ||
      !Number.isFinite(upper) ||
      lower < min ||
      upper > max ||
      lower > upper
    ) {
      return
    }
    setUrlState({
      min: lower === min ? null : lower,
      max: upper === max ? null : upper,
    })
  }

  return (
    <Popover className="shrink-0">
      <PopoverButton
        className={`flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-pill border px-4 text-[13px] leading-[18px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${urlState.min !== null || urlState.max !== null ? "border-line-strong bg-surface text-ink" : "border-line bg-surface text-ink"}`}
        type="button"
      >
        Price
      </PopoverButton>
      <PopoverPanel
        anchor={{ to: "bottom start", gap: 8, padding: 8 }}
        className="z-50 w-64 rounded-card border border-line bg-surface p-4 shadow-dock"
        data-testid="catalog-price-options"
        portal
      >
        <p className="mb-3 text-[13px] leading-[18px] text-ink-muted">
          {convertToLocale({
            amount: min,
            currency_code: indexedCurrency(currencyCode),
          })}{" "}
          –{" "}
          {convertToLocale({
            amount: max,
            currency_code: indexedCurrency(currencyCode),
          })}
        </p>
        <div className="flex gap-2">
          <label className="min-w-0 flex-1 text-[11px] leading-[14px] text-ink-muted">
            Minimum
            <input
              aria-label="Minimum price"
              className="mt-1 h-11 w-full rounded-tile border border-line bg-surface px-2 text-[13px] text-ink focus-visible:outline-2 focus-visible:outline-ink"
              max={max}
              min={min}
              onChange={(event) =>
                setValues((previous) => ({
                  ...previous,
                  min: event.target.value,
                }))
              }
              type="number"
              value={values.min}
            />
          </label>
          <label className="min-w-0 flex-1 text-[11px] leading-[14px] text-ink-muted">
            Maximum
            <input
              aria-label="Maximum price"
              className="mt-1 h-11 w-full rounded-tile border border-line bg-surface px-2 text-[13px] text-ink focus-visible:outline-2 focus-visible:outline-ink"
              max={max}
              min={min}
              onChange={(event) =>
                setValues((previous) => ({
                  ...previous,
                  max: event.target.value,
                }))
              }
              type="number"
              value={values.max}
            />
          </label>
        </div>
        <button
          className="mt-3 min-h-11 w-full rounded-pill bg-ink text-[13px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          onClick={apply}
          type="button"
        >
          Apply price
        </button>
      </PopoverPanel>
    </Popover>
  )
}

function QuickAdd({
  product,
  countryCode,
}: {
  product: CatalogProduct
  countryCode: string
}) {
  const [open, setOpen] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [QuickAddSheet, setQuickAddSheet] = useState<
    typeof import("@modules/store/components/quick-add-sheet").default | null
  >(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  const openSizeSheet = async () => {
    setLoadError(null)
    if (!QuickAddSheet) {
      try {
        const quickAddModule =
          await import("@modules/store/components/quick-add-sheet")
        setQuickAddSheet(() => quickAddModule.default)
      } catch {
        setLoadError("Size options could not be loaded. Please try again.")
        return
      }
    }
    setOpen(true)
  }

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen)
    if (!nextOpen) {
      requestAnimationFrame(() => triggerRef.current?.focus())
    }
  }

  return (
    <>
      <button
        aria-label={`Choose a size for ${product.title}`}
        className="absolute bottom-3 right-3 z-10 flex size-11 items-center justify-center rounded-pill bg-surface text-ink shadow-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        onClick={() => void openSizeSheet()}
        ref={triggerRef}
        type="button"
      >
        <Plus size={19} aria-hidden="true" />
      </button>
      {loadError ? (
        <p
          className="absolute bottom-16 right-3 z-20 max-w-[80vw] rounded-tile bg-surface px-3 py-2 text-[13px] leading-[18px] text-danger shadow-card"
          role="alert"
        >
          {loadError}
        </p>
      ) : null}
      {QuickAddSheet ? (
        <QuickAddSheet
          countryCode={countryCode}
          onOpenChange={handleOpenChange}
          open={open}
          product={product}
        />
      ) : null}
    </>
  )
}

function ProductTile({
  hit,
  product,
  countryCode,
  saved,
  toggleSaved,
  summary,
  currencyCode,
  eager,
  isList,
}: {
  hit: CatalogHit
  product: CatalogProduct
  countryCode: string
  saved: boolean
  toggleSaved: (product: CatalogProduct) => void
  summary?: ReviewSummary
  currencyCode: string
  eager: boolean
  isList: boolean
}) {
  const currentPrice = hit[priceAttribute("min_price", currencyCode)]
  const compareAt = hit[priceAttribute("original_price", currencyCode)]
  const discounted =
    typeof currentPrice === "number" &&
    typeof compareAt === "number" &&
    compareAt > currentPrice
  const percentOff = discounted
    ? Math.round(
        ((Number(compareAt) - Number(currentPrice)) / Number(compareAt)) * 100,
      )
    : 0
  return (
    <article
      className={`min-w-0 ${isList ? "flex gap-4" : ""}`}
      data-testid="catalog-product"
      data-product-id={product.id}
    >
      <div
        className={`group relative overflow-hidden rounded-card bg-surface-muted ${isList ? "aspect-square w-28 shrink-0" : "aspect-[4/5] flex-1"}`}
      >
        <LocalizedClientLink
          aria-label={`View ${product.title}`}
          className="absolute inset-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          href={`/products/${product.handle}`}
          prefetch={false}
        >
          {product.thumbnail ? (
            <StoreMediaImage
              metadata={product.metadata}
              originalUrl={product.thumbnail}
              use="productTile"
              alt={product.title ?? ""}
              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
              priority={eager}
              loading={eager ? undefined : "lazy"}
            />
          ) : (
            <span className="flex size-full items-center justify-center px-4 text-center text-[13px] leading-[18px] text-ink-muted">
              Image unavailable
            </span>
          )}
        </LocalizedClientLink>
        {discounted ? (
          <span
            className="absolute left-3 top-3 rounded-pill bg-accent px-3 py-1 text-[12px] font-semibold leading-4 text-white"
            data-testid="catalog-discount-badge"
          >
            {percentOff}% off
          </span>
        ) : null}
        <button
          aria-label={`${saved ? "Remove" : "Save"} ${product.title}${saved ? " from" : " to"} wishlist`}
          aria-pressed={saved}
          className="absolute right-3 top-3 z-10 flex size-11 items-center justify-center rounded-pill bg-surface/90 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          onClick={() => toggleSaved(product)}
          type="button"
        >
          <Heart
            aria-hidden="true"
            className={saved ? "fill-accent text-accent" : ""}
            size={19}
          />
        </button>
        <QuickAdd countryCode={countryCode} product={product} />
      </div>
      <div className={`${isList ? "min-w-0 flex-1 pt-1" : "mt-3"}`}>
        <LocalizedClientLink
          className="block rounded-tile focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          href={`/products/${product.handle}`}
          prefetch={false}
        >
          <h2 className="line-clamp-2 text-[15px] leading-[22px] text-ink">
            {product.title}
          </h2>
        </LocalizedClientLink>
        {typeof currentPrice === "number" ? (
          <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
            <span
              className={`text-[15px] font-bold leading-[22px] ${discounted ? "text-ink" : "text-ink"}`}
              data-testid="catalog-current-price"
            >
              {convertToLocale({
                amount: currentPrice,
                currency_code: indexedCurrency(currencyCode),
              })}
            </span>
            {discounted && typeof compareAt === "number" ? (
              <span
                className="text-[13px] leading-[18px] text-ink-muted line-through"
                data-testid="catalog-compare-at"
              >
                {convertToLocale({
                  amount: compareAt,
                  currency_code: indexedCurrency(currencyCode),
                })}
              </span>
            ) : null}
          </div>
        ) : (
          <p className="mt-1 text-[13px] leading-[18px] text-ink-muted">
            Price unavailable
          </p>
        )}
        {summary && summary.review_count > 0 ? (
          <p className="mt-1 flex items-center gap-1 text-[13px] leading-[18px] text-ink-muted">
            <Star size={14} aria-hidden="true" className="fill-ink text-ink" />
            <span>{summary.average_rating.toFixed(1)}</span>
            <span>({summary.review_count})</span>
          </p>
        ) : null}
      </div>
    </article>
  )
}

function CatalogResults({
  countryCode,
  currencyCode,
  isLoggedIn,
  initialWishlist,
  initialResults,
  searchQuery,
}: {
  countryCode: string
  currencyCode: string
  isLoggedIn: boolean
  initialWishlist: WishlistItem[]
  initialResults: ReactNode
  searchQuery: string
}) {
  const [urlState, setUrlState] = useCatalogUrlState()
  const {
    error,
    items,
    nbHits,
    priceRange,
    refresh,
    result,
    status,
  } = useCatalogSearch({ currencyCode, query: searchQuery, urlState })
  const [products, setProducts] = useState<CatalogProduct[]>([])
  const [reviews, setReviews] = useState<ReviewSummary[]>([])
  const [wishlistItems, setWishlistItems] = useState(initialWishlist)
  const savedIds = useMemo(
    () => wishlistItems.map((item) => item.product_id),
    [wishlistItems],
  )
  const [catalogError, setCatalogError] = useState<string | null>(null)
  const online = useOnline()
  const productIds = useMemo(
    () => items.map((item) => item.objectID).join(","),
    [items],
  )
  const productMap = useMemo(
    () => new Map(products.map((product) => [product.id, product])),
    [products],
  )
  const reviewMap = useMemo(
    () => new Map(reviews.map((summary) => [summary.product_id, summary])),
    [reviews],
  )

  useEffect(() => {
    if (isLoggedIn || typeof window === "undefined") {
      return
    }
    const timeout = window.setTimeout(() => {
      try {
        const parsed = parseGuestWishlist(
          JSON.parse(localStorage.getItem(GUEST_WISHLIST_KEY) ?? "[]"),
        )
        setWishlistItems(
          parsed.map((product_id) => ({
            id: product_id,
            product_id,
            variant_id: null,
          })),
        )
      } catch (caught) {
        setCatalogError(
          caught instanceof Error
            ? caught.message
            : "Saved items could not be read.",
        )
      }
    }, 0)
    return () => window.clearTimeout(timeout)
  }, [initialWishlist, isLoggedIn])

  useEffect(() => {
    let active = true
    const ids = productIds ? productIds.split(",") : []
    if (!ids.length) {
      return
    }
    void Promise.all([
      listProductsByIds({ countryCode, productIds: ids }),
      getReviewSummaries(ids),
    ])
      .then(([nextProducts, nextReviews]) => {
        if (active) {
          setCatalogError(null)
          setProducts(nextProducts)
          setReviews(nextReviews)
        }
      })
      .catch((caught: unknown) => {
        if (active) {
          setCatalogError(
            caught instanceof Error
              ? caught.message
              : "Catalog details could not be loaded.",
          )
        }
      })
    return () => {
      active = false
    }
  }, [countryCode, productIds])

  const toggleSaved = useCallback(
    async (product: CatalogProduct) => {
      setCatalogError(null)
      try {
        if (isLoggedIn) {
          const existing = initialWishlist.find(
            (item) => item.product_id === product.id,
          )
          if (existing) {
            await removeWishlistItem(existing.id)
            setWishlistItems((previous) =>
              previous.filter((item) => item.product_id !== product.id),
            )
          } else {
            const created = await addWishlistItem(product.id)
            setWishlistItems((previous) =>
              previous.some((item) => item.product_id === product.id)
                ? previous
                : [...previous, created],
            )
          }
          return
        }

        const next = savedIds.includes(product.id)
          ? savedIds.filter((id) => id !== product.id)
          : [...savedIds, product.id]
        localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(next))
        setWishlistItems(
          next.map((product_id) => ({
            id: product_id,
            product_id,
            variant_id: null,
          })),
        )
      } catch (caught) {
        setCatalogError(
          caught instanceof Error
            ? caught.message
            : "Wishlist could not be updated.",
        )
      }
    },
    [initialWishlist, isLoggedIn, savedIds],
  )

  const setSortUrlState = (next: Partial<CatalogUrlState>) =>
    void setUrlState(next)

  if (!online) {
    return (
      <div className="py-16 text-center" role="status">
        <p className="text-[15px] leading-[22px] text-ink">
          You’re offline. Catalog filters need a connection.
        </p>
        <button
          className="mt-4 rounded-pill border border-line-strong px-5 py-3 text-[15px] font-semibold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          onClick={() => refresh()}
          type="button"
        >
          Try again
        </button>
      </div>
    )
  }

  if (status === "error") {
    return (
      <div className="py-16 text-center" role="alert">
        <p className="text-[15px] leading-[22px] text-danger">
          Catalog is unavailable right now
          {error?.message ? `: ${error.message}` : "."}
        </p>
        <button
          className="mt-4 rounded-pill border border-line-strong px-5 py-3 text-[15px] font-semibold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          onClick={() => refresh()}
          type="button"
        >
          Try again
        </button>
      </div>
    )
  }

  return (
    <div data-testid="catalog-results">
      <div
        className="no-scrollbar mb-4 flex items-center gap-2 overflow-x-auto overflow-y-hidden pb-2 pt-1"
        data-testid="catalog-filter-strip"
      >
        <SlidersHorizontal
          aria-hidden="true"
          className="mr-1 shrink-0 text-ink-muted"
          size={18}
        />
        <SortPill setUrlState={setSortUrlState} urlState={urlState} />
        <FacetPill
          items={getValueFacetItems(result, "size_values")}
          label="Size"
          setUrlState={setSortUrlState}
          urlKey="size"
          urlState={urlState}
        />
        <FacetPill
          items={getValueFacetItems(result, "color_values")}
          label="Color"
          setUrlState={setSortUrlState}
          urlKey="color"
          urlState={urlState}
        />
        <PricePill
          currencyCode={currencyCode}
          priceRange={priceRange}
          setUrlState={setSortUrlState}
          urlState={urlState}
        />
        <FacetPill
          items={getValueFacetItems(result, "category")}
          label="Category"
          setUrlState={setSortUrlState}
          urlKey="category"
          urlState={urlState}
        />
      </div>
      <div className="mb-5 flex min-h-11 items-center justify-between gap-3">
        <p
          className="text-[13px] leading-[18px] text-ink-muted"
          data-testid="catalog-result-count"
        >
          {nbHits} {nbHits === 1 ? "piece" : "pieces"}
        </p>
        <div
          aria-label="Catalog layout"
          className="flex items-center rounded-pill bg-surface-muted p-1"
        >
          <button
            aria-label="Grid view"
            aria-pressed={urlState.view !== "list"}
            className={`flex size-10 items-center justify-center rounded-pill focus-visible:outline-2 focus-visible:outline-ink ${urlState.view !== "list" ? "bg-surface text-ink shadow-card" : "text-ink-muted"}`}
            onClick={() => setSortUrlState({ view: "grid" })}
            type="button"
          >
            <LayoutGrid size={18} aria-hidden="true" />
          </button>
          <button
            aria-label="List view"
            aria-pressed={urlState.view === "list"}
            className={`flex size-10 items-center justify-center rounded-pill focus-visible:outline-2 focus-visible:outline-ink ${urlState.view === "list" ? "bg-surface text-ink shadow-card" : "text-ink-muted"}`}
            onClick={() => setSortUrlState({ view: "list" })}
            type="button"
          >
            <List size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
      {catalogError ? (
        <p className="mb-4 text-[13px] leading-[18px] text-danger" role="alert">
          {catalogError}
        </p>
      ) : null}
      {!searchQuery &&
      !urlState.size.length &&
      !urlState.color.length &&
      !urlState.category.length &&
      urlState.min === null &&
      urlState.max === null &&
      urlState.sort === "featured" &&
      status === "loading" ? (
        initialResults
      ) : status === "loading" || products.length < items.length ? (
        <div
          aria-label="Loading catalog"
          className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-6"
          data-testid="catalog-loading"
        >
          {Array.from({ length: 6 }, (_, index) => (
            <div className="animate-pulse" key={index}>
              <div className="aspect-[4/5] rounded-card bg-surface-muted" />
              <div className="mt-3 h-4 rounded-pill bg-surface-muted" />
              <div className="mt-2 h-4 w-2/3 rounded-pill bg-surface-muted" />
            </div>
          ))}
        </div>
      ) : !items.length ? (
        <div className="py-16 text-center" data-testid="catalog-empty">
          <p className="text-[15px] leading-[22px] text-ink">
            No pieces match these filters.
          </p>
          <button
            className="mt-3 min-h-11 rounded-pill px-4 text-[13px] font-semibold text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ink"
            onClick={() => {
              void setUrlState({
                size: [],
                color: [],
                category: [],
                sort: "featured",
                min: null,
                max: null,
              })
            }}
            type="button"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <ul
          className={`grid w-full gap-x-3 gap-y-7 md:gap-x-6 md:gap-y-10 ${urlState.view === "list" ? "grid-cols-1" : "grid-cols-2 md:grid-cols-3"}`}
          data-testid="catalog-products"
        >
          {items
            .flatMap((hit) => {
              const product = productMap.get(hit.objectID)
              return product ? [{ hit, product }] : []
            })
            .map(({ hit, product }, index) => (
              <li key={hit.objectID}>
                <ProductTile
                  countryCode={countryCode}
                  currencyCode={currencyCode}
                  eager={index === 0}
                  hit={hit}
                  isList={urlState.view === "list"}
                  product={product}
                  saved={savedIds.includes(product.id)}
                  summary={reviewMap.get(product.id)}
                  toggleSaved={(selected) => void toggleSaved(selected)}
                />
              </li>
            ))}
        </ul>
      )}
    </div>
  )
}

export default function CatalogExperience({
  countryCode,
  currencyCode,
  isLoggedIn,
  initialWishlist,
  initialResults,
}: {
  countryCode: string
  currencyCode: string
  isLoggedIn: boolean
  initialWishlist: WishlistItem[]
  initialResults: ReactNode
}) {
  const [searchQuery, setSearchQuery] = useQueryState(
    "q",
    parseAsString.withDefault("").withOptions({
      history: "replace",
      shallow: true,
    }),
  )
  const [inputState, setInputState] = useState({
    query: searchQuery,
    value: searchQuery,
  })
  if (inputState.query !== searchQuery) {
    setInputState({ query: searchQuery, value: searchQuery })
  }
  const inputValue = inputState.value
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const query = useMemo(() => searchQuery.trim().slice(0, 160), [searchQuery])
  useEffect(
    () => () => {
      if (timer.current) {
        clearTimeout(timer.current)
      }
    },
    [],
  )

  const updateQuery = (value: string) => {
    setInputState({ query: searchQuery, value })
    if (timer.current) {
      clearTimeout(timer.current)
    }
    timer.current = setTimeout(() => {
      void setSearchQuery(value.trim() || null)
    }, 250)
  }

  return (
    <div
      className="content-container pb-[calc(var(--dock-height)+var(--safe-bottom)+16px)] pt-5 md:pb-12 md:pt-10"
      data-testid="catalog-container"
    >
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <p className="text-[13px] leading-[18px] text-ink-muted">
            Luxe &amp; Lace
          </p>
          <h1 className="mt-1 text-[28px] font-bold leading-8 text-ink">
            All pieces
          </h1>
        </div>
      </div>
      <div className="mb-5 flex min-h-14 items-center gap-3 rounded-pill border border-line bg-surface-muted px-4 focus-within:border-line-strong">
        <Search
          aria-hidden="true"
          className="shrink-0 text-ink-muted"
          size={19}
        />
        <input
          aria-label="Search catalog"
          className="min-w-0 flex-1 bg-transparent text-[15px] leading-[22px] text-ink outline-none placeholder:text-ink-muted"
          onChange={(event) => updateQuery(event.target.value)}
          placeholder="Search pieces"
          type="search"
          value={inputValue}
        />
        {inputValue ? (
          <button
            aria-label="Clear search"
            className="flex size-11 items-center justify-center rounded-pill text-ink-muted focus-visible:outline-2 focus-visible:outline-ink"
            onClick={() => updateQuery("")}
            type="button"
          >
            <X size={18} aria-hidden="true" />
          </button>
        ) : null}
      </div>
      <CatalogResults
        countryCode={countryCode}
        currencyCode={currencyCode}
        initialWishlist={initialWishlist}
        isLoggedIn={isLoggedIn}
        initialResults={initialResults}
        searchQuery={query}
      />
    </div>
  )
}
