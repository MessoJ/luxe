export const PRODUCT_INDEX_NAME = "product"
const MEDUSA_BACKEND_URL =
  process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ?? "http://localhost:9000"
const SEARCH_PATH = "/store/search"
const LOCALE_COOKIE_NAME = "_medusa_locale"

function resolveBackendUrl(): string {
  if (typeof window !== "undefined") {
    try {
      const parsed = new URL(MEDUSA_BACKEND_URL)
      const isLocalBackend =
        parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1"
      const isLocalBrowser =
        window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1"
      if (isLocalBackend && !isLocalBrowser) {
        parsed.hostname = window.location.hostname
        return parsed.toString().replace(/\/+$/, "")
      }
    } catch {
      // fall through
    }
  }
  return MEDUSA_BACKEND_URL.replace(/\/+$/, "")
}

export const SEARCH_PRICE_CURRENCIES = ["kes"] as const

export type PriceField =
  | "min_price"
  | "max_price"
  | "original_price"
  | "on_sale"

export type ProductSearchHit = {
  id: string
  score?: number
  document: Record<string, unknown>
}

export type ProductSearchFacet =
  | {
      type: "value"
      values: { value: string; count: number }[]
    }
  | {
      type: "stats"
      min: number
      max: number
      avg?: number
      sum?: number
      count: number
    }

export type ProductSearchResult = {
  hits: ProductSearchHit[]
  facets?: Record<string, ProductSearchFacet>
  metadata: {
    skip: number
    take: number
    count: number | null
    query?: string
  }
}

export type ProductSearchRequest = {
  query: string
  take: number
  skip?: number
  filters?: Record<string, unknown>
  order?: Record<string, "ASC" | "DESC">
  facets?: (
    | { field: string; type: "value"; limit?: number; sort?: "count" | "alpha" }
    | { field: string; type: "stats" }
  )[]
  disjunctiveFacets?: boolean
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isValueFacet(value: unknown): value is Extract<
  ProductSearchFacet,
  { type: "value" }
> {
  return (
    isRecord(value) &&
    value.type === "value" &&
    Array.isArray(value.values) &&
    value.values.every(
      (entry) =>
        isRecord(entry) &&
        typeof entry.value === "string" &&
        typeof entry.count === "number",
    )
  )
}

function isStatsFacet(value: unknown): value is Extract<
  ProductSearchFacet,
  { type: "stats" }
> {
  return (
    isRecord(value) &&
    value.type === "stats" &&
    typeof value.min === "number" &&
    typeof value.max === "number" &&
    typeof value.count === "number"
  )
}

function isSearchResult(value: unknown): value is ProductSearchResult {
  if (
    !isRecord(value) ||
    !Array.isArray(value.hits) ||
    !isRecord(value.metadata)
  ) {
    return false
  }

  const facetsValid =
    value.facets === undefined ||
    (isRecord(value.facets) &&
      Object.values(value.facets).every(
        (facet) => isValueFacet(facet) || isStatsFacet(facet),
      ))

  return (
    value.hits.every(
      (hit) =>
        isRecord(hit) &&
        typeof hit.id === "string" &&
        isRecord(hit.document) &&
        (hit.score === undefined || typeof hit.score === "number"),
    ) &&
    typeof value.metadata.skip === "number" &&
    typeof value.metadata.take === "number" &&
    (typeof value.metadata.count === "number" ||
      value.metadata.count === null) &&
    facetsValid
  )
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

export async function searchProducts(
  input: ProductSearchRequest,
): Promise<ProductSearchResult> {
  const publishableKey = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
  if (!publishableKey) {
    throw new Error("Store API publishable key is not configured.")
  }

  const response = await fetch(`${resolveBackendUrl()}${SEARCH_PATH}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-publishable-api-key": publishableKey,
      ...getLocaleHeader(),
    },
    body: JSON.stringify({
      queries: [
        {
          entity: PRODUCT_INDEX_NAME,
          filters: { q: input.query, ...input.filters },
          pagination: {
            skip: input.skip ?? 0,
            take: input.take,
            ...(input.order ? { order: input.order } : {}),
          },
          search_options: {
            match_strategy: "last",
            count: "exact",
            facets: input.facets ?? [],
            disjunctive_facets: input.disjunctiveFacets ?? false,
          },
        },
      ],
    }),
  })

  if (!response.ok) {
    throw new Error(`Product search failed with status ${response.status}.`)
  }

  const payload: unknown = await response.json()
  if (
    !isRecord(payload) ||
    !Array.isArray(payload.results) ||
    payload.results.length !== 1 ||
    !isSearchResult(payload.results[0])
  ) {
    throw new Error("Product search returned an invalid response.")
  }

  return payload.results[0]
}

/**
 * The indexed currency to read prices in for a region. A region whose currency
 * the index doesn't hold falls back to the first one, so the listing still
 * shows a price rather than none.
 */
export const indexedCurrency = (currencyCode: string) => {
  const code = currencyCode.toLowerCase()
  return SEARCH_PRICE_CURRENCIES.includes(
    code as (typeof SEARCH_PRICE_CURRENCIES)[number],
  )
    ? code
    : SEARCH_PRICE_CURRENCIES[0]
}

export const priceAttribute = (field: PriceField, currencyCode: string) =>
  `${field}_${indexedCurrency(currencyCode)}`
