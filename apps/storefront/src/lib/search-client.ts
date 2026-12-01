import {
  createInstantSearchAdapter,
  type SearchQuery,
  type SearchResult,
} from "@medusajs/instantsearch-adapter"

export const PRODUCT_INDEX_NAME = "product"
const MEDUSA_BACKEND_URL =
  process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ?? "http://localhost:9000"
const SEARCH_PATH = "/store/search"
const LOCALE_COOKIE_NAME = "_medusa_locale"

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function isSearchResult(value: unknown): value is SearchResult {
  if (
    !isRecord(value) ||
    !Array.isArray(value.hits) ||
    !isRecord(value.metadata)
  ) {
    return false
  }

  return (
    value.hits.every(
      (hit) =>
        isRecord(hit) && typeof hit.id === "string" && isRecord(hit.document),
    ) &&
    typeof value.metadata.skip === "number" &&
    typeof value.metadata.take === "number" &&
    (typeof value.metadata.count === "number" || value.metadata.count === null)
  )
}

function isSearchResultArray(value: unknown): value is SearchResult[] {
  return Array.isArray(value) && value.every(isSearchResult)
}

function getLocaleHeader(): Record<string, string> {
  if (typeof document === "undefined") {
    return {}
  }

  const localeCookie = document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith(`${LOCALE_COOKIE_NAME}=`))

  return localeCookie
    ? {
        "x-medusa-locale": decodeURIComponent(
          localeCookie.slice(`${LOCALE_COOKIE_NAME}=`.length),
        ),
      }
    : {}
}

async function requestSearch(queries: SearchQuery[]): Promise<SearchResult[]> {
  const publishableKey = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
  if (!publishableKey) {
    throw new Error("Store API publishable key is not configured.")
  }

  const response = await fetch(`${MEDUSA_BACKEND_URL}${SEARCH_PATH}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-publishable-api-key": publishableKey,
      ...getLocaleHeader(),
    },
    body: JSON.stringify({ queries }),
  })

  if (!response.ok) {
    throw new Error(`Product search failed with status ${response.status}.`)
  }

  const payload: unknown = await response.json()
  if (!isRecord(payload) || !isSearchResultArray(payload.results)) {
    throw new Error("Product search returned an invalid response.")
  }

  return payload.results
}

/**
 * The currencies the product index holds prices in, one field set each. Keep
 * in sync with `PRICE_CURRENCIES` in the backend's `src/search/product.ts`.
 */
export const SEARCH_PRICE_CURRENCIES = ["kes"]

export type PriceField =
  "min_price" | "max_price" | "original_price" | "on_sale"

/**
 * The indexed currency to read prices in for a region. A region whose currency
 * the index doesn't hold falls back to the first one, so the listing still
 * shows a price rather than none.
 */
export const indexedCurrency = (currencyCode: string) => {
  const code = currencyCode.toLowerCase()
  return SEARCH_PRICE_CURRENCIES.includes(code)
    ? code
    : SEARCH_PRICE_CURRENCIES[0]
}

export const priceAttribute = (field: PriceField, currencyCode: string) =>
  `${field}_${indexedCurrency(currencyCode)}`

/**
 * Shared by the navbar search drawer and the store listing. An empty query
 * searches rather than short-circuiting, which is what the listing needs to
 * show every product before anything is refined.
 */
export const { searchClient } = createInstantSearchAdapter({
  requester: requestSearch,
  additionalSearchParameters: {
    search_options: {
      match_strategy: "last",
    },
  },
  // Range widgets read `facets_stats`, which the adapter only produces for
  // fields listed here. The price fields are declared with a `stats` facet on
  // the index, which is what makes the stats available at all.
  numericAttributes: SEARCH_PRICE_CURRENCIES.flatMap((currency) => [
    `min_price_${currency}`,
    `max_price_${currency}`,
  ]),
})
