import { Metadata } from "next"
import { notFound } from "next/navigation"

import { retrieveCustomer } from "@lib/data/customer"
import { listProductsByIds } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { listSearchHistory } from "@lib/data/search-history"
import { searchProducts } from "@lib/search-client"
import {
  buildProductSearchRequest,
  normalizeSearchSort,
  SEARCH_PAGE_SIZE,
} from "@lib/search-query"
import SearchExperience from "@modules/search/components/search-experience"

type Props = {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<{
    q?: string | string[]
    sort?: string | string[]
    cat?: string | string[]
    sale?: string | string[]
  }>
}

const getParam = (value?: string | string[]) =>
  (Array.isArray(value) ? value[0] : value)?.trim().slice(0, 160) ?? ""

export async function generateMetadata(props: Props): Promise<Metadata> {
  const query = getParam((await props.searchParams).q)
  return {
    title: query ? `Search results for "${query}" | Luxe & Lace` : "Search | Luxe & Lace",
    robots: { index: false, follow: true },
  }
}

export default async function SearchPage(props: Props) {
  const { countryCode } = await props.params
  const resolvedSearchParams = await props.searchParams
  const query = getParam(resolvedSearchParams.q)
  const sort = normalizeSearchSort(getParam(resolvedSearchParams.sort))
  const category = getParam(resolvedSearchParams.cat)
  const onSale = getParam(resolvedSearchParams.sale) === "1"

  const [region, customer] = await Promise.all([
    getRegion(countryCode),
    retrieveCustomer(),
  ])
  if (!region) {
    notFound()
  }

  const initialRequest = buildProductSearchRequest({
    query,
    sort,
    category: category || null,
    onSale,
    currencyCode: region.currency_code,
    take: SEARCH_PAGE_SIZE,
    skip: 0,
  })

  const initialSearchResult = await searchProducts(initialRequest)

  const [initialHistory, initialProducts] = await Promise.all([
    customer ? listSearchHistory() : Promise.resolve([]),
    listProductsByIds({
      countryCode,
      productIds: initialSearchResult.hits.map((hit) => hit.id),
    }),
  ])

  return (
    <SearchExperience
      countryCode={countryCode}
      currencyCode={region.currency_code}
      initialCategory={category}
      initialHistory={initialHistory}
      initialOnSale={onSale}
      initialProducts={initialProducts}
      initialQuery={query}
      initialSearchResult={initialSearchResult}
      initialSort={sort}
      isLoggedIn={Boolean(customer)}
    />
  )
}
