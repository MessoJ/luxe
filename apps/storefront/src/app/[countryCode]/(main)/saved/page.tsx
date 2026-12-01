import { Metadata } from "next"
import { notFound } from "next/navigation"

import { retrieveCustomer } from "@lib/data/customer"
import { getRegion } from "@lib/data/regions"
import { listWishlistItems } from "@lib/data/wishlist"
import SavedPieces from "@modules/wishlist/components/saved-pieces"

export const metadata: Metadata = {
  title: "Saved pieces",
  robots: { index: false, follow: false },
}

export default async function SavedPage(props: {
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
    <SavedPieces
      countryCode={countryCode}
      currencyCode={region.currency_code}
      initialWishlist={initialWishlist}
      isLoggedIn={Boolean(customer)}
    />
  )
}
