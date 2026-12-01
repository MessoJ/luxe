import { Metadata } from "next"
import { notFound } from "next/navigation"

import { retrieveCustomer } from "@lib/data/customer"
import { listWishlistItems } from "@lib/data/wishlist"
import { getRegion } from "@lib/data/regions"
import CatalogExperience from "@modules/store/components/catalog-experience"

export const metadata: Metadata = {
  title: "Shop",
  description: "Explore lingerie and apparel from Luxe & Lace.",
}

export default async function StorePage(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params
  const [region, customer] = await Promise.all([
    getRegion(countryCode),
    retrieveCustomer(),
  ])

  if (!region) {
    notFound()
  }

  const initialWishlist = customer ? await listWishlistItems() : []

  return (
    <CatalogExperience
      countryCode={countryCode}
      currencyCode={region.currency_code}
      initialWishlist={initialWishlist}
      isLoggedIn={Boolean(customer)}
    />
  )
}
