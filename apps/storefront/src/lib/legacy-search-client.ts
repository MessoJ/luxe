import {
  createInstantSearchAdapter,
  type SearchQuery,
  type SearchResult,
} from "@medusajs/instantsearch-adapter"

import { SEARCH_PRICE_CURRENCIES } from "./search-client"

const MEDUSA_BACKEND_URL =
  process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ?? "http://localhost:9000"
const SEARCH_PATH = "/store/search"
const LOCALE_COOKIE_NAME = "_medusa_locale"

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isSearchResult(value: unknown): value is SearchResult {
  return (
    isRecord(value) &&
    Array.isArray(value.hits) &&
    isRecord(value.metadata) &&
    value.hits.every(
      (hit) =>
        isRecord(hit) &&
        typeof hit.id === "string" &&
        isRecord(hit.document),
    ) &&
    typeof value.metadata.skip === "number" &&
    typeof value.metadata.take === "number" &&
    (typeof value.metadata.count === "number" ||
      value.metadata.count === null)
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

async function requestSearch(
  queries: SearchQuery[],
): Promise<SearchResult[]> {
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
  if (
    !isRecord(payload) ||
    !Array.isArray(payload.results) ||
    !payload.results.every(isSearchResult)
  ) {
    throw new Error("Product search returned an invalid response.")
  }

  return payload.results
}

export const { searchClient } = createInstantSearchAdapter({
  requester: requestSearch,
  additionalSearchParameters: {
    search_options: {
      match_strategy: "last",
    },
  },
  numericAttributes: SEARCH_PRICE_CURRENCIES.flatMap((currency) => [
    `min_price_${currency}`,
    `max_price_${currency}`,
  ]),
})
