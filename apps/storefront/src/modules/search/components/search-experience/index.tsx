"use client"

import type { HttpTypes } from "@medusajs/types"
import { ArrowLeft, Search, SlidersHorizontal, Sparkles, Tag, X } from "lucide-react"
import { parseAsString, useQueryState } from "nuqs"
import { useEffect, useMemo, useRef, useState } from "react"

import { listProductsByIds } from "@lib/data/products"
import { recordAnonymousSearchAnalytics } from "@lib/data/search-analytics"
import {
  clearSearchHistory,
  deleteSearchHistoryEntry,
  recordSearchHistory,
  type SearchHistoryEntry,
} from "@lib/data/search-history"
import { useOnline } from "@lib/hooks/use-online"
import {
  indexedCurrency,
  priceAttribute,
  searchProducts,
  type ProductSearchHit,
  type ProductSearchResult,
} from "@lib/search-client"
import {
  buildProductSearchRequest,
  normalizeSearchSort,
  POPULAR_SEARCH_TERMS,
  SEARCH_PAGE_SIZE,
  type SearchSortOption,
} from "@lib/search-query"
import { convertToLocale } from "@lib/util/money"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import StoreMediaImage from "@modules/common/components/store-media-image"

const GUEST_HISTORY_KEY = "luxe.search-history.v1"

function parseGuestHistory(value: unknown): string[] {
  if (!Array.isArray(value) || value.length > 10) {
    throw new Error("Saved search history is unreadable.")
  }

  const entries: string[] = []
  for (const entry of value) {
    if (typeof entry !== "string") {
      throw new Error("Saved search history is unreadable.")
    }
    const query = entry.trim()
    if (!query || query.length > 160) {
      throw new Error("Saved search history is unreadable.")
    }
    entries.push(query)
  }
  return entries
}

type SearchHit = ProductSearchHit
type SearchStatus = "loading" | "idle" | "error"

type HistoryItem = Pick<SearchHistoryEntry, "id" | "query"> & {
  created_at?: string
}

function SearchInput({
  value,
  onChange,
  onSelectHistory,
}: {
  value: string
  onChange: (value: string) => void
  onSelectHistory: (value: string) => void
}) {
  return (
    <div className="flex min-h-13 items-center gap-3 rounded-pill border border-line bg-surface px-4 shadow-sm focus-within:border-ink focus-within:ring-2 focus-within:ring-ink/15">
      <Search size={19} aria-hidden="true" className="shrink-0 text-ink-muted" />
      <input
        aria-label="Search products"
        autoComplete="off"
        className="min-w-0 flex-1 bg-transparent text-[15px] leading-[22px] text-ink outline-none placeholder:text-ink-muted"
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            onSelectHistory("")
          }
        }}
        placeholder="Search bras, panties, lace sets, satin sleepwear..."
        type="search"
        value={value}
        data-testid="search-input"
      />
      {value ? (
        <button
          aria-label="Clear search"
          className="flex size-10 shrink-0 items-center justify-center rounded-pill text-ink-muted transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-ink"
          onClick={() => onSelectHistory("")}
          type="button"
        >
          <X size={17} aria-hidden="true" />
        </button>
      ) : null}
      <LocalizedClientLink
        aria-label="Browse all filters in store"
        className="flex size-10 shrink-0 items-center justify-center rounded-pill border border-line bg-canvas text-ink transition-colors hover:bg-elevated focus-visible:outline-2 focus-visible:outline-ink"
        href="/store"
      >
        <SlidersHorizontal size={16} aria-hidden="true" />
      </LocalizedClientLink>
    </div>
  )
}

function SearchActivity({
  query,
  status,
  resultCount,
  settledQuery,
  isLoggedIn,
  onHistoryChange,
  onGuestQuery,
  onError,
}: {
  query: string
  status: SearchStatus
  resultCount: number
  settledQuery: string
  isLoggedIn: boolean
  onHistoryChange: (entry: SearchHistoryEntry) => void
  onGuestQuery: (query: string) => void
  onError: (message: string | null) => void
}) {
  const lastRecorded = useRef("")
  const callbacksRef = useRef({ onHistoryChange, onGuestQuery, onError })
  useEffect(() => {
    callbacksRef.current = { onHistoryChange, onGuestQuery, onError }
  })

  useEffect(() => {
    const trimmed = query.trim()
    if (!trimmed) {
      lastRecorded.current = ""
      return
    }
    if (
      status !== "idle" ||
      settledQuery !== trimmed ||
      lastRecorded.current === trimmed
    ) {
      return
    }

    lastRecorded.current = trimmed
    callbacksRef.current.onError(null)
    const historyTask = isLoggedIn
      ? recordSearchHistory(trimmed).then(callbacksRef.current.onHistoryChange)
      : Promise.resolve().then(() => callbacksRef.current.onGuestQuery(trimmed))
    void Promise.all([
      recordAnonymousSearchAnalytics(trimmed, resultCount),
      historyTask,
    ]).catch((error: unknown) => {
      callbacksRef.current.onError(
        error instanceof Error
          ? error.message
          : "Search activity could not be saved."
      )
    })
  }, [isLoggedIn, query, resultCount, settledQuery, status])

  return null
}

function SearchResults({
  currencyCode,
  countryCode,
  items,
  resultCount,
  status,
  error,
  loadingMore,
  hasMore,
  onLoadMore,
  refresh,
  initialProducts,
  initialProductIds,
  onSelectSuggestion,
  onResetFilters,
  hasActiveFilters,
}: {
  currencyCode: string
  countryCode: string
  items: SearchHit[]
  resultCount: number
  status: SearchStatus
  error: Error | null
  loadingMore: boolean
  hasMore: boolean
  onLoadMore: () => void
  refresh: () => void
  initialProducts: HttpTypes.StoreProduct[]
  initialProductIds: string
  onSelectSuggestion: (term: string) => void
  onResetFilters: () => void
  hasActiveFilters: boolean
}) {
  const online = useOnline()
  const productIds = items.map((item) => item.id).join(",")
  const [productState, setProductState] = useState<{
    ids: string
    products: HttpTypes.StoreProduct[]
    error: string | null
  }>({
    ids: initialProductIds,
    products: initialProducts,
    error: null,
  })
  const [reloadProducts, setReloadProducts] = useState(0)
  const productError =
    productState.ids === productIds ? productState.error : null

  const productsById = useMemo(
    () =>
      new Map(
        (productState.ids === productIds ? productState.products : []).map(
          (product) => [product.id, product]
        )
      ),
    [productIds, productState]
  )

  useEffect(() => {
    if (productState.ids === productIds && reloadProducts === 0) {
      return
    }

    let active = true
    const ids = productIds ? productIds.split(",") : []
    if (!ids.length) {
      return
    }

    void listProductsByIds({ countryCode, productIds: ids })
      .then((nextProducts) => {
        if (active) {
          setProductState({
            ids: productIds,
            products: nextProducts,
            error: null,
          })
        }
      })
      .catch((caught: unknown) => {
        if (active) {
          setProductState({
            ids: productIds,
            products: [],
            error:
              caught instanceof Error
                ? caught.message
                : "Search result images could not be loaded.",
          })
        }
      })

    return () => {
      active = false
    }
  }, [countryCode, productIds, productState.ids, reloadProducts])

  const minPriceAttribute = priceAttribute("min_price", currencyCode)
  const originalPriceAttribute = priceAttribute("original_price", currencyCode)
  const onSaleAttribute = priceAttribute("on_sale", currencyCode)
  const currency = indexedCurrency(currencyCode)

  if (!online) {
    return (
      <div
        className="rounded-card border border-line bg-surface py-12 text-center"
        role="status"
      >
        <p className="text-[15px] leading-[22px] text-ink">
          You&apos;re offline. Check your connection to search the catalog.
        </p>
        <button
          className="mt-4 rounded-pill border border-line-strong px-5 py-2.5 text-[14px] font-semibold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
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
      <div
        className="rounded-card border border-line bg-surface py-12 text-center"
        role="alert"
      >
        <p className="text-[15px] leading-[22px] text-danger">
          Search is unavailable right now
          {error?.message ? `: ${error.message}` : "."}
        </p>
        <button
          className="mt-4 rounded-pill border border-line-strong px-5 py-2.5 text-[14px] font-semibold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          onClick={() => refresh()}
          type="button"
        >
          Try again
        </button>
      </div>
    )
  }

  if (status === "loading") {
    return (
      <ul
        aria-label="Loading search results"
        className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4"
        data-testid="search-loading"
      >
        {Array.from({ length: 8 }, (_, index) => (
          <li
            className="animate-pulse overflow-hidden rounded-card border border-line bg-surface p-3"
            key={index}
          >
            <div className="aspect-[4/5] w-full rounded-tile bg-canvas" />
            <div className="mt-3 h-4 w-3/4 rounded-pill bg-canvas" />
            <div className="mt-2 h-3.5 w-1/2 rounded-pill bg-canvas" />
          </li>
        ))}
      </ul>
    )
  }

  if (!items.length) {
    return (
      <div
        className="rounded-card border border-line bg-surface p-8 text-center"
        data-testid="search-empty"
      >
        <p className="font-serif text-[22px] font-normal text-ink">
          No pieces matched that search.
        </p>
        <p className="mt-1.5 text-[13px] leading-[19px] text-ink-muted">
          Try a different keyword, clear active filters, or explore a popular
          search below.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex h-9 items-center rounded-pill bg-ink px-4 text-[12px] font-medium text-surface transition-opacity hover:opacity-90"
            >
              Clear filters
            </button>
          ) : null}
          {POPULAR_SEARCH_TERMS.slice(0, 4).map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => onSelectSuggestion(term)}
              className="inline-flex h-9 items-center rounded-pill border border-line bg-canvas px-4 text-[12px] font-medium text-ink transition-colors hover:bg-elevated"
            >
              {term}
            </button>
          ))}
        </div>
      </div>
    )
  }

  return (
    <section aria-label="Search results" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p
          className="text-[13px] leading-[18px] text-ink-muted"
          data-testid="search-result-count"
        >
          Showing <strong className="font-semibold text-ink">{items.length}</strong>{" "}
          {resultCount > items.length ? `of ${resultCount} ` : ""}
          {resultCount === 1 ? "piece" : "pieces"}
        </p>
      </div>

      {productError ? (
        <div className="mb-4 flex flex-wrap items-center gap-3" role="alert">
          <p className="text-[13px] leading-[18px] text-danger">
            Product image details could not be loaded: {productError}
          </p>
          <button
            className="text-[13px] font-semibold text-ink underline underline-offset-2"
            onClick={() => setReloadProducts((version) => version + 1)}
            type="button"
          >
            Try again
          </button>
        </div>
      ) : null}

      <ul
        className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4"
        data-testid="search-results"
      >
        {items.map((hit, index) => {
          const amount = hit.document[minPriceAttribute]
          const originalAmount = hit.document[originalPriceAttribute]
          const isOnSale =
            hit.document[onSaleAttribute] === true &&
            typeof amount === "number" &&
            typeof originalAmount === "number" &&
            originalAmount > amount
          const category = Array.isArray(hit.document.category)
            ? hit.document.category.find(
                (value): value is string => typeof value === "string"
              )
            : undefined
          const handle =
            typeof hit.document.handle === "string"
              ? hit.document.handle
              : undefined
          const title =
            typeof hit.document.title === "string"
              ? hit.document.title
              : "Product"
          const product = productsById.get(hit.id)
          const imageUrl =
            product?.thumbnail ||
            (typeof hit.document.thumbnail === "string"
              ? hit.document.thumbnail
              : null)

          return (
            <li key={hit.id} className="min-w-0">
              <LocalizedClientLink
                className="group flex h-full flex-col overflow-hidden rounded-card border border-line bg-surface transition-colors hover:border-ink/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                href={handle ? `/products/${handle}` : "/store"}
                data-product-id={hit.id}
                prefetch={false}
              >
                <div className="relative aspect-[4/5] w-full overflow-hidden bg-canvas">
                  {imageUrl ? (
                    <StoreMediaImage
                      metadata={product?.metadata}
                      originalUrl={imageUrl}
                      use="productTile"
                      alt={title}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      priority={index < 2}
                      loading={index < 2 ? undefined : "lazy"}
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[12px] text-ink-muted">
                      No image
                    </div>
                  )}
                  {isOnSale ? (
                    <span className="absolute left-2.5 top-2.5 rounded-pill bg-ink px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-surface">
                      Sale
                    </span>
                  ) : null}
                </div>

                <div className="flex flex-1 flex-col justify-between p-3 sm:p-3.5">
                  <div>
                    {category ? (
                      <span className="block truncate text-[11px] font-medium uppercase tracking-[0.1em] text-ink-muted">
                        {category}
                      </span>
                    ) : null}
                    <h3 className="mt-0.5 line-clamp-2 text-[14px] font-medium leading-[19px] text-ink">
                      <span className="sr-only">View </span>
                      {title}
                    </h3>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-baseline gap-2">
                    {typeof amount === "number" ? (
                      <>
                        <span className="text-[14px] font-semibold tabular-nums text-ink">
                          {convertToLocale({
                            amount,
                            currency_code: currency,
                          })}
                        </span>
                        {isOnSale ? (
                          <span className="text-[12px] tabular-nums text-ink-muted line-through">
                            {convertToLocale({
                              amount: originalAmount,
                              currency_code: currency,
                            })}
                          </span>
                        ) : null}
                      </>
                    ) : (
                      <span className="text-[12px] text-ink-muted">
                        Price unavailable
                      </span>
                    )}
                  </div>
                </div>
              </LocalizedClientLink>
            </li>
          )
        })}
      </ul>

      {hasMore ? (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            disabled={loadingMore}
            onClick={onLoadMore}
            data-testid="search-load-more"
            className="inline-flex h-11 items-center justify-center rounded-pill border border-line bg-surface px-6 text-[13px] font-medium text-ink transition-colors hover:bg-canvas disabled:opacity-50"
          >
            {loadingMore ? "Loading more pieces…" : "Load more pieces"}
          </button>
        </div>
      ) : null}
    </section>
  )
}

export default function SearchExperience({
  countryCode,
  currencyCode,
  initialCategory = "",
  initialHistory,
  initialOnSale = false,
  initialQuery,
  initialProducts,
  initialSearchResult,
  initialSort = "relevance",
  isLoggedIn,
}: {
  countryCode: string
  currencyCode: string
  initialCategory?: string
  initialHistory: SearchHistoryEntry[]
  initialOnSale?: boolean
  initialQuery: string
  initialProducts: HttpTypes.StoreProduct[]
  initialSearchResult: ProductSearchResult
  initialSort?: SearchSortOption
  isLoggedIn: boolean
}) {
  const [query, setQuery] = useQueryState(
    "q",
    parseAsString.withDefault(initialQuery).withOptions({
      history: "replace",
      shallow: true,
    })
  )
  const [sortParam, setSortParam] = useQueryState(
    "sort",
    parseAsString.withDefault(initialSort).withOptions({
      history: "replace",
      shallow: true,
    })
  )
  const [categoryParam, setCategoryParam] = useQueryState(
    "cat",
    parseAsString.withDefault(initialCategory).withOptions({
      history: "replace",
      shallow: true,
    })
  )
  const [saleParam, setSaleParam] = useQueryState(
    "sale",
    parseAsString.withDefault(initialOnSale ? "1" : "").withOptions({
      history: "replace",
      shallow: true,
    })
  )

  const activeSort = normalizeSearchSort(sortParam)
  const activeCategory = categoryParam.trim()
  const activeOnSale = saleParam === "1"

  const [inputState, setInputState] = useState({ query, value: query })
  if (inputState.query !== query) {
    setInputState({ query, value: query })
  }
  const inputValue = inputState.value

  const [history, setHistory] = useState<HistoryItem[]>(() => {
    if (isLoggedIn) {
      return initialHistory
    }
    if (typeof window === "undefined") {
      return []
    }
    try {
      const saved = localStorage.getItem(GUEST_HISTORY_KEY)
      const parsed = parseGuestHistory(saved ? JSON.parse(saved) : [])
      return parsed.map((value) => ({
        id: value.toLocaleLowerCase("en-KE"),
        query: value,
      }))
    } catch {
      return []
    }
  })

  const [historyError, setHistoryError] = useState<string | null>(null)
  const [activityError, setActivityError] = useState<string | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const historyLoaded = true
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const searchQuery = query.trim().slice(0, 160)
  const requestSignature = JSON.stringify({
    query: searchQuery,
    sort: activeSort,
    category: activeCategory,
    onSale: activeOnSale,
  })
  const initialSignature = JSON.stringify({
    query: initialQuery,
    sort: initialSort,
    category: initialCategory,
    onSale: initialOnSale,
  })

  const [reloadSearch, setReloadSearch] = useState(0)
  const [searchState, setSearchState] = useState<{
    signature: string
    version: number
    status: SearchStatus
    result: ProductSearchResult | null
    error: Error | null
  }>(() => ({
    signature: initialSignature,
    version: 0,
    status: "idle",
    result: initialSearchResult,
    error: null,
  }))

  const currentSearch =
    searchState.signature === requestSignature &&
    searchState.version === reloadSearch
      ? searchState
      : {
          signature: requestSignature,
          version: reloadSearch,
          status: "loading" as const,
          result: null,
          error: null,
        }

  const searchResult = currentSearch.result
  const searchStatus = currentSearch.status
  const searchError = currentSearch.error
  const searchHits = searchResult?.hits ?? []
  const searchResultCount =
    searchResult?.metadata.count ?? searchResult?.hits.length ?? 0
  const settledQuery = searchStatus === "idle" ? searchQuery : ""
  const hasActiveFilters = Boolean(activeCategory || activeOnSale)

  const categoryFacets = useMemo(() => {
    const facet = searchResult?.facets?.category
    if (facet && facet.type === "value") {
      return facet.values
        .filter((entry) => entry.count > 0)
        .slice(0, 10)
    }
    return []
  }, [searchResult])

  useEffect(
    () => () => {
      if (timer.current) {
        clearTimeout(timer.current)
      }
    },
    []
  )

  useEffect(() => {
    if (
      searchState.signature === requestSignature &&
      searchState.version === reloadSearch
    ) {
      return
    }

    let active = true
    const req = buildProductSearchRequest({
      query: searchQuery,
      sort: activeSort,
      category: activeCategory || null,
      onSale: activeOnSale,
      currencyCode,
      take: SEARCH_PAGE_SIZE,
      skip: 0,
    })

    void searchProducts(req)
      .then((result) => {
        if (active) {
          setSearchState({
            signature: requestSignature,
            version: reloadSearch,
            status: "idle",
            result,
            error: null,
          })
        }
      })
      .catch((caught: unknown) => {
        if (active) {
          setSearchState({
            signature: requestSignature,
            version: reloadSearch,
            status: "error",
            result: null,
            error:
              caught instanceof Error
                ? caught
                : new Error("Search is unavailable right now."),
          })
        }
      })

    return () => {
      active = false
    }
  }, [
    activeCategory,
    activeOnSale,
    activeSort,
    currencyCode,
    reloadSearch,
    requestSignature,
    searchQuery,
    searchState.signature,
    searchState.version,
  ])

  const handleLoadMore = async () => {
    if (loadingMore || !searchResult) return
    setLoadingMore(true)
    try {
      const next = await searchProducts(
        buildProductSearchRequest({
          query: searchQuery,
          sort: activeSort,
          category: activeCategory || null,
          onSale: activeOnSale,
          currencyCode,
          take: SEARCH_PAGE_SIZE,
          skip: searchHits.length,
        })
      )
      setSearchState((prev) => {
        if (!prev.result) return prev
        const existingIds = new Set(prev.result.hits.map((h) => h.id))
        const appended = next.hits.filter((h) => !existingIds.has(h.id))
        return {
          ...prev,
          result: {
            ...next,
            hits: [...prev.result.hits, ...appended],
          },
        }
      })
    } finally {
      setLoadingMore(false)
    }
  }

  const saveGuestHistory = (entries: HistoryItem[]) => {
    const values = entries.map((entry) => entry.query).slice(0, 10)
    localStorage.setItem(GUEST_HISTORY_KEY, JSON.stringify(values))
    setHistory(
      values.map((value) => ({
        id: value.toLocaleLowerCase("en-KE"),
        query: value,
      }))
    )
  }

  const recordGuestQuery = (value: string) => {
    const normalized = value.trim().toLocaleLowerCase("en-KE")
    const next = [
      { id: normalized, query: value.trim() },
      ...history.filter(
        (entry) => entry.query.toLocaleLowerCase("en-KE") !== normalized
      ),
    ].slice(0, 10)
    saveGuestHistory(next)
  }

  const handleHistoryChange = (entry: SearchHistoryEntry) => {
    setHistory((previous) =>
      [
        { id: entry.id, query: entry.query, created_at: entry.created_at },
        ...previous.filter((item) => item.id !== entry.id),
      ].slice(0, 10)
    )
  }

  const updateQuery = (value: string) => {
    setInputState({ query, value })
    if (timer.current) {
      clearTimeout(timer.current)
    }
    timer.current = setTimeout(() => {
      void setQuery(value.trim() || null)
    }, 220)
  }

  const selectQuery = (value: string) => {
    if (timer.current) {
      clearTimeout(timer.current)
    }
    setInputState({ query, value })
    void setQuery(value.trim() || null)
  }

  const resetFilters = () => {
    void setCategoryParam(null)
    void setSaleParam(null)
    void setSortParam(null)
  }

  const removeHistoryItem = async (item: HistoryItem) => {
    setHistoryError(null)
    try {
      if (isLoggedIn) {
        await deleteSearchHistoryEntry(item.id)
        setHistory((previous) =>
          previous.filter((entry) => entry.id !== item.id)
        )
      } else {
        saveGuestHistory(history.filter((entry) => entry.id !== item.id))
      }
    } catch (error) {
      setHistoryError(
        error instanceof Error
          ? error.message
          : "Search history could not be updated."
      )
    }
  }

  const clearHistory = async () => {
    setHistoryError(null)
    try {
      if (isLoggedIn) {
        await clearSearchHistory()
        setHistory([])
      } else {
        localStorage.removeItem(GUEST_HISTORY_KEY)
        setHistory([])
      }
    } catch (error) {
      setHistoryError(
        error instanceof Error
          ? error.message
          : "Search history could not be cleared."
      )
    }
  }

  const refreshSearch = () => setReloadSearch((version) => version + 1)

  return (
    <div
      className="min-h-[75vh] bg-canvas pb-[calc(var(--dock-height)+var(--safe-bottom)+24px)] pt-5 text-ink md:pb-14 md:pt-10"
      data-testid="search-container"
    >
      <div className="content-container max-w-6xl">
        <div className="mb-5 flex items-center gap-3">
          <LocalizedClientLink
            aria-label="Back to shop"
            className="flex size-11 items-center justify-center rounded-pill border border-line bg-surface text-ink transition-colors hover:bg-elevated focus-visible:outline-2 focus-visible:outline-ink"
            href="/store"
          >
            <ArrowLeft size={19} aria-hidden="true" />
          </LocalizedClientLink>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
              Catalog discovery
            </p>
            <h1 className="font-serif text-[28px] font-normal leading-8 text-ink sm:text-[32px]">
              Search
            </h1>
          </div>
        </div>

        <SearchActivity
          isLoggedIn={isLoggedIn}
          onError={setActivityError}
          onGuestQuery={recordGuestQuery}
          onHistoryChange={handleHistoryChange}
          query={searchQuery}
          resultCount={searchResultCount}
          settledQuery={settledQuery}
          status={searchStatus}
        />

        <SearchInput
          onChange={updateQuery}
          onSelectHistory={selectQuery}
          value={inputValue}
        />

        {/* Quick suggestions + Filter & Sort bar */}
        <div className="mt-4 flex flex-col gap-3 border-b border-line pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Search filters"
            >
              <button
                type="button"
                onClick={() => void setCategoryParam(null)}
                className={
                  !activeCategory
                    ? "rounded-pill bg-ink px-3.5 py-1.5 text-[12px] font-medium text-surface"
                    : "rounded-pill border border-line bg-surface px-3.5 py-1.5 text-[12px] font-medium text-ink transition-colors hover:bg-elevated"
                }
              >
                All pieces
              </button>

              <button
                type="button"
                onClick={() => void setSaleParam(activeOnSale ? null : "1")}
                data-testid="search-filter-sale"
                className={
                  activeOnSale
                    ? "inline-flex items-center gap-1.5 rounded-pill bg-ink px-3.5 py-1.5 text-[12px] font-medium text-surface"
                    : "inline-flex items-center gap-1.5 rounded-pill border border-line bg-surface px-3.5 py-1.5 text-[12px] font-medium text-ink transition-colors hover:bg-elevated"
                }
              >
                <Tag size={12} aria-hidden="true" />
                <span>On sale</span>
              </button>

              {categoryFacets.map((facet) => {
                const selected = activeCategory === facet.value
                return (
                  <button
                    key={facet.value}
                    type="button"
                    onClick={() =>
                      void setCategoryParam(selected ? null : facet.value)
                    }
                    className={
                      selected
                        ? "rounded-pill bg-ink px-3.5 py-1.5 text-[12px] font-medium text-surface"
                        : "rounded-pill border border-line bg-surface px-3.5 py-1.5 text-[12px] font-medium text-ink transition-colors hover:bg-elevated"
                    }
                  >
                    {facet.value}{" "}
                    <span className="opacity-65">({facet.count})</span>
                  </button>
                )
              })}

              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-pill px-2.5 py-1 text-[12px] font-medium text-ink-muted underline underline-offset-4 hover:text-ink"
                >
                  Clear filters
                </button>
              ) : null}
            </div>

            <label className="inline-flex shrink-0 items-center gap-2 text-[12px] text-ink-muted">
              <span>Sort</span>
              <select
                aria-label="Sort search results"
                value={activeSort}
                onChange={(e) => {
                  const v = normalizeSearchSort(e.target.value)
                  void setSortParam(v === "relevance" ? null : v)
                }}
                data-testid="search-sort-select"
                className="h-9 rounded-pill border border-line bg-surface px-3.5 text-[12px] font-medium text-ink focus:border-ink focus:outline-none"
              >
                <option value="relevance">Relevance</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="latest">Newest arrivals</option>
              </select>
            </label>
          </div>
        </div>

        {activityError ? (
          <p className="mt-3 text-[13px] leading-[18px] text-danger" role="alert">
            {activityError}
          </p>
        ) : null}

        {query || hasActiveFilters ? (
          <div className="mt-6">
            <SearchResults
              countryCode={countryCode}
              currencyCode={currencyCode}
              error={searchError}
              hasActiveFilters={hasActiveFilters}
              hasMore={searchHits.length < searchResultCount}
              initialProductIds={initialSearchResult.hits
                .map((hit) => hit.id)
                .join(",")}
              initialProducts={initialProducts}
              items={searchHits}
              loadingMore={loadingMore}
              onLoadMore={() => void handleLoadMore()}
              onResetFilters={resetFilters}
              onSelectSuggestion={selectQuery}
              refresh={refreshSearch}
              resultCount={searchResultCount}
              status={searchStatus}
            />
          </div>
        ) : (
          <div className="mt-6 space-y-8">
            <section aria-labelledby="search-popular-heading">
              <div className="mb-3 flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                <Sparkles size={14} aria-hidden="true" />
                <h2 id="search-popular-heading">Popular searches</h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {POPULAR_SEARCH_TERMS.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => selectQuery(term)}
                    className="inline-flex h-10 items-center rounded-pill border border-line bg-surface px-4 text-[13px] font-medium text-ink transition-colors hover:border-ink/40 hover:bg-elevated"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </section>

            <section aria-labelledby="search-history-heading">
              <div className="mb-3 flex items-center justify-between">
                <h2
                  className="font-serif text-[22px] font-normal leading-7 text-ink"
                  id="search-history-heading"
                >
                  Recent searches
                </h2>
                {history.length ? (
                  <button
                    className="min-h-10 rounded-pill px-3 text-[12px] font-semibold text-ink-muted underline decoration-line-strong underline-offset-4 hover:text-ink focus-visible:outline-2 focus-visible:outline-ink"
                    onClick={() => void clearHistory()}
                    type="button"
                  >
                    Clear all
                  </button>
                ) : null}
              </div>
              {historyError ? (
                <p
                  className="mb-3 text-[13px] leading-[18px] text-danger"
                  role="alert"
                >
                  {historyError}
                </p>
              ) : null}
              {!historyLoaded ? (
                <div
                  aria-label="Loading search history"
                  className="h-10 w-40 animate-pulse rounded-pill bg-surface"
                />
              ) : history.length ? (
                <ul className="flex flex-wrap gap-2">
                  {history.map((item) => (
                    <li
                      className="flex min-h-10 items-center rounded-pill border border-line bg-surface pl-4 pr-1"
                      key={item.id}
                    >
                      <button
                        className="py-1.5 text-[13px] leading-[18px] text-ink focus-visible:outline-2 focus-visible:outline-ink"
                        onClick={() => selectQuery(item.query)}
                        type="button"
                      >
                        {item.query}
                      </button>
                      <button
                        aria-label={`Remove ${item.query} from search history`}
                        className="ml-1 flex size-8 items-center justify-center rounded-pill text-ink-muted hover:bg-canvas focus-visible:outline-2 focus-visible:outline-ink"
                        onClick={() => void removeHistoryItem(item)}
                        type="button"
                      >
                        <X size={14} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[13px] leading-[18px] text-ink-muted">
                  Your recent searches will appear here.
                </p>
              )}
            </section>

            <section aria-labelledby="search-recommended-heading">
              <h2
                className="mb-4 font-serif text-[22px] font-normal leading-7 text-ink"
                id="search-recommended-heading"
              >
                Recommended pieces
              </h2>
              <SearchResults
                countryCode={countryCode}
                currencyCode={currencyCode}
                error={searchError}
                hasActiveFilters={hasActiveFilters}
                hasMore={searchHits.length < searchResultCount}
                initialProductIds={initialSearchResult.hits
                  .map((hit) => hit.id)
                  .join(",")}
                initialProducts={initialProducts}
                items={searchHits}
                loadingMore={loadingMore}
                onLoadMore={() => void handleLoadMore()}
                onResetFilters={resetFilters}
                onSelectSuggestion={selectQuery}
                refresh={refreshSearch}
                resultCount={searchResultCount}
                status={searchStatus}
              />
            </section>
          </div>
        )}
      </div>
    </div>
  )
}
