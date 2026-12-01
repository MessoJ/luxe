"use client"

import type { Hit, SearchClient } from "instantsearch.js"
import Image from "next/image"
import { parseAsString, useQueryState } from "nuqs"
import { useCallback, useEffect, useRef, useState } from "react"
import {
  Configure,
  InstantSearch,
  useHits,
  useInstantSearch,
  useStats,
} from "react-instantsearch"
import { ArrowLeft, Search, SlidersHorizontal, X } from "lucide-react"

import { recordAnonymousSearchAnalytics } from "@lib/data/search-analytics"
import {
  clearSearchHistory,
  deleteSearchHistoryEntry,
  recordSearchHistory,
  type SearchHistoryEntry,
} from "@lib/data/search-history"
import {
  indexedCurrency,
  priceAttribute,
  PRODUCT_INDEX_NAME,
  searchClient,
} from "@lib/search-client"
import { getStoreImageUrl } from "@lib/util/get-store-image-url"
import { BLUR_PLACEHOLDER } from "@lib/util/image-blur"
import { useOnline } from "@lib/hooks/use-online"
import { convertToLocale } from "@lib/util/money"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import type { HitPricing } from "@modules/store/components/store-hits/price"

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

type SearchHit = Hit<
  HitPricing & {
    title?: string | null
    handle?: string | null
    thumbnail?: string | null
    category?: string[]
  }
>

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
    <div className="flex min-h-14 items-center gap-3 rounded-pill border border-line bg-surface-muted px-4 focus-within:border-line-strong focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink">
      <Search size={20} aria-hidden="true" className="shrink-0 text-ink-muted" />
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
        placeholder="Search pieces"
        type="search"
        value={value}
      />
      {value ? (
        <button
          aria-label="Clear search"
          className="flex size-11 shrink-0 items-center justify-center rounded-pill text-ink-muted hover:bg-surface focus-visible:outline-2 focus-visible:outline-ink"
          onClick={() => onSelectHistory("")}
          type="button"
        >
          <X size={18} aria-hidden="true" />
        </button>
      ) : null}
      <LocalizedClientLink
        aria-label="Browse filters"
        className="flex size-11 shrink-0 items-center justify-center rounded-pill text-ink hover:bg-surface focus-visible:outline-2 focus-visible:outline-ink"
        href="/store"
      >
        <SlidersHorizontal size={18} aria-hidden="true" />
      </LocalizedClientLink>
    </div>
  )
}

function SearchActivity({
  query,
  isLoggedIn,
  onHistoryChange,
  onGuestQuery,
  onError,
}: {
  query: string
  isLoggedIn: boolean
  onHistoryChange: (entry: SearchHistoryEntry) => void
  onGuestQuery: (query: string) => void
  onError: (message: string | null) => void
}) {
  const { status } = useInstantSearch()
  const { nbHits } = useStats()
  const lastRecorded = useRef("")

  useEffect(() => {
    const trimmed = query.trim()
    if (!trimmed) {
      lastRecorded.current = ""
      return
    }
    if (status !== "idle" || lastRecorded.current === trimmed) {
      return
    }

    lastRecorded.current = trimmed
    onError(null)
    const historyTask = isLoggedIn
      ? recordSearchHistory(trimmed).then(onHistoryChange)
      : Promise.resolve().then(() => onGuestQuery(trimmed))
    void Promise.all([
      recordAnonymousSearchAnalytics(trimmed, nbHits),
      historyTask,
    ]).catch((error: unknown) => {
      onError(
        error instanceof Error
          ? error.message
          : "Search activity could not be saved.",
      )
    })
  }, [
    isLoggedIn,
    nbHits,
    onError,
    onGuestQuery,
    onHistoryChange,
    query,
    status,
  ])

  return null
}

function SearchResults({ currencyCode }: { currencyCode: string }) {
  const { items } = useHits<SearchHit>()
  const { status, error, refresh } = useInstantSearch()
  const { nbHits } = useStats()
  const online = useOnline()

  const minPriceAttribute = priceAttribute("min_price", currencyCode)
  const currency = indexedCurrency(currencyCode)

  if (!online) {
    return (
      <div className="py-12 text-center" role="status">
        <p className="text-[15px] leading-[22px] text-ink">
          You’re offline. Check your connection to search the catalog.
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
      <div className="py-12 text-center" role="alert">
        <p className="text-[15px] leading-[22px] text-danger">
          Search is unavailable right now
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

  if (status === "loading" || status === "stalled") {
    return (
      <ul
        aria-label="Loading search results"
        className="space-y-4"
        data-testid="search-loading"
      >
        {Array.from({ length: 4 }, (_, index) => (
          <li className="flex animate-pulse gap-4" key={index}>
            <div className="size-[72px] shrink-0 rounded-tile bg-surface-muted" />
            <div className="flex flex-1 flex-col justify-center gap-2">
              <div className="h-4 w-3/4 rounded-pill bg-surface-muted" />
              <div className="h-3 w-1/2 rounded-pill bg-surface-muted" />
            </div>
          </li>
        ))}
      </ul>
    )
  }

  if (!items.length) {
    return (
      <div className="py-12 text-center" data-testid="search-empty">
        <p className="text-[15px] leading-[22px] text-ink">
          No pieces matched that search.
        </p>
        <p className="mt-1 text-[13px] leading-[18px] text-ink-muted">
          Try another name, style, or size.
        </p>
      </div>
    )
  }

  return (
    <section aria-label="Search results">
      <p
        className="mb-4 text-[13px] leading-[18px] text-ink-muted"
        data-testid="search-result-count"
      >
        {nbHits} {nbHits === 1 ? "piece" : "pieces"}
      </p>
      <ul className="space-y-4" data-testid="search-results">
        {items.map((hit) => {
          const amount = hit[minPriceAttribute]
          const category = hit.category?.[0]
          return (
            <li key={hit.objectID}>
              <LocalizedClientLink
                aria-label={`View ${hit.title ?? "piece"}`}
                className="flex min-h-[72px] gap-4 rounded-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                href={hit.handle ? `/products/${hit.handle}` : "/store"}
                data-product-id={hit.objectID}
              >
                <div className="relative size-[72px] shrink-0 overflow-hidden rounded-tile bg-surface-muted">
                  {hit.thumbnail ? (
                    <Image
                      alt=""
                      blurDataURL={BLUR_PLACEHOLDER}
                      className="object-cover"
                      fill
                      placeholder="blur"
                      sizes="72px"
                      src={getStoreImageUrl(hit.thumbnail)}
                    />
                  ) : null}
                </div>
                <div className="flex min-w-0 flex-1 flex-col justify-center">
                  <span className="line-clamp-2 text-[15px] font-semibold leading-[22px] text-ink">
                    {hit.title}
                  </span>
                  {category ? (
                    <span className="mt-0.5 text-[13px] leading-[18px] text-ink-muted">
                      {category}
                    </span>
                  ) : null}
                  {typeof amount === "number" ? (
                    <span className="mt-1 text-[15px] font-semibold leading-[22px] text-ink">
                      {convertToLocale({
                        amount,
                        currency_code: currency,
                      })}
                    </span>
                  ) : (
                    <span className="mt-1 text-[13px] leading-[18px] text-ink-muted">
                      Price unavailable
                    </span>
                  )}
                </div>
              </LocalizedClientLink>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export default function SearchExperience({
  currencyCode,
  initialHistory,
  initialQuery,
  isLoggedIn,
}: {
  currencyCode: string
  initialHistory: SearchHistoryEntry[]
  initialQuery: string
  isLoggedIn: boolean
}) {
  const [query, setQuery] = useQueryState(
    "q",
    parseAsString.withDefault(initialQuery).withOptions({
      history: "replace",
      shallow: true,
    }),
  )
  const [inputState, setInputState] = useState({ query, value: query })
  if (inputState.query !== query) {
    setInputState({ query, value: query })
  }
  const inputValue = inputState.value
  const [history, setHistory] = useState<HistoryItem[]>(initialHistory)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [activityError, setActivityError] = useState<string | null>(null)
  const [historyLoaded, setHistoryLoaded] = useState(isLoggedIn)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (isLoggedIn) {
      setHistory(initialHistory)
      setHistoryLoaded(true)
      return
    }

    try {
      const saved = localStorage.getItem(GUEST_HISTORY_KEY)
      const parsed = parseGuestHistory(saved ? JSON.parse(saved) : [])
      setHistory(
        parsed.map((value) => ({
          id: value.toLocaleLowerCase("en-KE"),
          query: value,
        })),
      )
      setHistoryLoaded(true)
    } catch (error) {
      setHistoryError(
        error instanceof Error
          ? error.message
          : "Saved search history could not be read.",
      )
      setHistoryLoaded(true)
    }
  }, [initialHistory, isLoggedIn])

  useEffect(
    () => () => {
      if (timer.current) {
        clearTimeout(timer.current)
      }
    },
    [],
  )

  const saveGuestHistory = useCallback((entries: HistoryItem[]) => {
    const values = entries.map((entry) => entry.query).slice(0, 10)
    localStorage.setItem(GUEST_HISTORY_KEY, JSON.stringify(values))
    setHistory(
      values.map((value) => ({
        id: value.toLocaleLowerCase("en-KE"),
        query: value,
      })),
    )
  }, [])

  const recordGuestQuery = useCallback(
    (value: string) => {
      const normalized = value.trim().toLocaleLowerCase("en-KE")
      const next = [
        { id: normalized, query: value.trim() },
        ...history.filter(
          (entry) => entry.query.toLocaleLowerCase("en-KE") !== normalized,
        ),
      ].slice(0, 10)
      saveGuestHistory(next)
    },
    [history, saveGuestHistory],
  )

  const handleHistoryChange = useCallback((entry: SearchHistoryEntry) => {
    setHistory((previous) =>
      [
        { id: entry.id, query: entry.query, created_at: entry.created_at },
        ...previous.filter((item) => item.id !== entry.id),
      ].slice(0, 10),
    )
  }, [])

  const updateQuery = useCallback(
    (value: string) => {
      setInputState({ query, value })
      if (timer.current) {
        clearTimeout(timer.current)
      }
      timer.current = setTimeout(() => {
        void setQuery(value.trim() || null)
      }, 250)
    },
    [query, setQuery],
  )

  const selectQuery = useCallback(
    (value: string) => {
      if (timer.current) {
        clearTimeout(timer.current)
      }
      setInputState({ query, value })
      void setQuery(value.trim() || null)
    },
    [query, setQuery],
  )

  const removeHistoryItem = async (item: HistoryItem) => {
    setHistoryError(null)
    try {
      if (isLoggedIn) {
        await deleteSearchHistoryEntry(item.id)
        setHistory((previous) =>
          previous.filter((entry) => entry.id !== item.id),
        )
      } else {
        saveGuestHistory(history.filter((entry) => entry.id !== item.id))
      }
    } catch (error) {
      setHistoryError(
        error instanceof Error
          ? error.message
          : "Search history could not be updated.",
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
          : "Search history could not be cleared.",
      )
    }
  }

  return (
    <div
      className="content-container pb-[calc(var(--dock-height)+var(--safe-bottom)+16px)] pt-5 md:pb-12 md:pt-10"
      data-testid="search-container"
    >
      <div className="mb-5 flex items-center gap-3">
        <LocalizedClientLink
          aria-label="Back to shop"
          className="flex size-11 items-center justify-center rounded-pill text-ink hover:bg-surface focus-visible:outline-2 focus-visible:outline-ink"
          href="/store"
        >
          <ArrowLeft size={20} aria-hidden="true" />
        </LocalizedClientLink>
        <h1 className="text-[28px] font-bold leading-8 text-ink">Search</h1>
      </div>
      <InstantSearch
        indexName={PRODUCT_INDEX_NAME}
        searchClient={searchClient as unknown as SearchClient}
        future={{ preserveSharedStateOnUnmount: true }}
      >
        <Configure hitsPerPage={6} query={query} />
        <SearchActivity
          isLoggedIn={isLoggedIn}
          onError={setActivityError}
          onGuestQuery={recordGuestQuery}
          onHistoryChange={handleHistoryChange}
          query={query}
        />
        <SearchInput
          onChange={updateQuery}
          onSelectHistory={selectQuery}
          value={inputValue}
        />
        {activityError ? (
          <p className="mt-3 text-[13px] leading-[18px] text-danger" role="alert">
            {activityError}
          </p>
        ) : null}
        {query ? (
          <div className="mt-6">
            <SearchResults currencyCode={currencyCode} />
          </div>
        ) : (
          <div className="mt-7 space-y-8">
            <section aria-labelledby="search-history-heading">
              <div className="mb-3 flex items-center justify-between">
                <h2
                  className="text-[20px] font-bold leading-[26px] text-ink"
                  id="search-history-heading"
                >
                  History
                </h2>
                {history.length ? (
                  <button
                    className="min-h-11 rounded-pill px-3 text-[13px] font-semibold text-ink-muted underline decoration-line-strong underline-offset-4 focus-visible:outline-2 focus-visible:outline-ink"
                    onClick={() => void clearHistory()}
                    type="button"
                  >
                    Clear all
                  </button>
                ) : null}
              </div>
              {historyError ? (
                <p className="mb-3 text-[13px] leading-[18px] text-danger" role="alert">
                  {historyError}
                </p>
              ) : null}
              {!historyLoaded ? (
                <div
                  aria-label="Loading search history"
                  className="h-10 w-40 animate-pulse rounded-pill bg-surface-muted"
                />
              ) : history.length ? (
                <ul className="flex flex-wrap gap-2">
                  {history.map((item) => (
                    <li
                      className="flex min-h-11 items-center rounded-pill bg-surface-muted pl-4 pr-1"
                      key={item.id}
                    >
                      <button
                        className="py-2 text-[13px] leading-[18px] text-ink focus-visible:outline-2 focus-visible:outline-ink"
                        onClick={() => selectQuery(item.query)}
                        type="button"
                      >
                        {item.query}
                      </button>
                      <button
                        aria-label={`Remove ${item.query} from search history`}
                        className="ml-1 flex size-9 items-center justify-center rounded-pill text-ink-muted hover:bg-surface focus-visible:outline-2 focus-visible:outline-ink"
                        onClick={() => void removeHistoryItem(item)}
                        type="button"
                      >
                        <X size={15} aria-hidden="true" />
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
                className="mb-4 text-[20px] font-bold leading-[26px] text-ink"
                id="search-recommended-heading"
              >
                Recommended
              </h2>
              <SearchResults currencyCode={currencyCode} />
            </section>
          </div>
        )}
      </InstantSearch>
    </div>
  )
}
