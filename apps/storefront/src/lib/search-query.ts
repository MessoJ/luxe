import { priceAttribute, type ProductSearchRequest } from "./search-client"

export type SearchSortOption = "relevance" | "price_asc" | "price_desc" | "latest"

export const SEARCH_PAGE_SIZE = 12

export const POPULAR_SEARCH_TERMS = [
  "Seamless Bra",
  "Lace Bikini",
  "Satin Pajamas",
  "Thongs",
  "Boxer Shorts",
  "Period Care",
] as const

export function normalizeSearchSort(value?: string | null): SearchSortOption {
  if (value === "price_asc" || value === "price_desc" || value === "latest") {
    return value
  }
  return "relevance"
}

export function buildProductSearchRequest({
  query,
  sort = "relevance",
  category,
  onSale = false,
  currencyCode,
  take = SEARCH_PAGE_SIZE,
  skip = 0,
}: {
  query: string
  sort?: SearchSortOption
  category?: string | null
  onSale?: boolean
  currencyCode: string
  take?: number
  skip?: number
}): ProductSearchRequest {
  const minPriceField = priceAttribute("min_price", currencyCode)
  const onSaleField = priceAttribute("on_sale", currencyCode)

  const conditions: Record<string, unknown>[] = []
  if (category?.trim()) {
    conditions.push({ category: { $contains: category.trim() } })
  }
  if (onSale) {
    conditions.push({ [onSaleField]: { $eq: true } })
  }

  const filters = conditions.length ? { $and: conditions } : undefined

  const order =
    sort === "price_asc"
      ? ({ [minPriceField]: "ASC" } as const)
      : sort === "price_desc"
        ? ({ [minPriceField]: "DESC" } as const)
        : sort === "latest"
          ? ({ created_at: "DESC" } as const)
          : undefined

  return {
    query,
    take,
    skip,
    ...(filters ? { filters } : {}),
    ...(order ? { order } : {}),
    facets: [{ field: "category", type: "value", limit: 16, sort: "count" }],
    disjunctiveFacets: true,
  }
}
