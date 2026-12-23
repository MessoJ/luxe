import { Metadata } from "next"
import { notFound } from "next/navigation"

import { retrieveCustomer } from "@lib/data/customer"
import { listWishlistItems } from "@lib/data/wishlist"
import { getRegion } from "@lib/data/regions"
import { listProducts } from "@lib/data/products"
import CatalogExperience from "@modules/store/components/catalog-experience"
import CatalogGrid from "@modules/store/components/catalog-grid"

export const metadata: Metadata = {
  title: "Shop All Intimates & Essentials",
  description:
    "Browse seamless bras, scalloped lace sets, breathable panties, thongs, and satin sleepwear with discreet Kenya-wide delivery.",
  openGraph: {
    title: "Shop All Intimates & Essentials | Luxe & Lace",
    description:
      "Browse seamless bras, scalloped lace sets, breathable panties, thongs, and satin sleepwear with discreet Kenya-wide delivery.",
    images: [
      {
        url: "/opengraph-image.jpg",
        width: 1200,
        height: 630,
        alt: "Luxe & Lace — Shop All Intimates & Essentials",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Shop All Intimates & Essentials | Luxe & Lace",
    description:
      "Browse seamless bras, scalloped lace sets, breathable panties, thongs, and satin sleepwear with discreet Kenya-wide delivery.",
    images: ["/twitter-image.jpg"],
  },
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
  const initialCatalog = await listProducts({
    countryCode,
    pageParam: 1,
    queryParams: { limit: 12 },
  })

  return (
    <CatalogExperience
      countryCode={countryCode}
      currencyCode={region.currency_code}
      initialResults={
        <CatalogGrid
          compact
          currencyCode={region.currency_code}
          products={initialCatalog.response.products}
        />
      }
      initialWishlist={initialWishlist}
      isLoggedIn={Boolean(customer)}
    />
  )
}
