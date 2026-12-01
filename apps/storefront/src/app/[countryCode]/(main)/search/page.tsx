import { Metadata } from "next"
import { notFound } from "next/navigation"

import { retrieveCustomer } from "@lib/data/customer"
import { getRegion } from "@lib/data/regions"
import { listSearchHistory } from "@lib/data/search-history"
import SearchExperience from "@modules/search/components/search-experience"

type Props = {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<{ q?: string | string[] }>
}

const getQuery = (q?: string | string[]) =>
  (Array.isArray(q) ? q[0] : q)?.trim().slice(0, 160) ?? ""

export async function generateMetadata(props: Props): Promise<Metadata> {
  const query = getQuery((await props.searchParams).q)
  return {
    title: query ? `Search results for "${query}"` : "Search",
    robots: { index: false, follow: true },
  }
}

export default async function SearchPage(props: Props) {
  const { countryCode } = await props.params
  const query = getQuery((await props.searchParams).q)
  const [region, customer] = await Promise.all([
    getRegion(countryCode),
    retrieveCustomer(),
  ])
  if (!region) {
    notFound()
  }

  const initialHistory = customer ? await listSearchHistory() : []

  return (
    <SearchExperience
      currencyCode={region.currency_code}
      initialHistory={initialHistory}
      initialQuery={query}
      isLoggedIn={Boolean(customer)}
    />
  )
}
