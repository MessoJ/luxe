import { Metadata } from "next"

import CategoryProductRows, {
  type CategoryRow,
} from "@modules/home/components/category-product-rows"
import CollectionShowcase from "@modules/home/components/collection-showcase"
import LookbookStage, {
  type LookbookLook,
  type LookbookProduct,
} from "@modules/home/components/lookbook-stage"
import NewArrivalsSection from "@modules/home/components/new-arrivals"
import PromoBannersSection from "@modules/home/components/promo-banners"
import TrustStrip from "@modules/home/components/trust-strip"
import { listCategories } from "@lib/data/categories"
import { getActiveContentBlocks } from "@lib/data/content-blocks"
import { listCollections } from "@lib/data/collections"

export const dynamic = "force-dynamic"
import { listPublishedLooks } from "@lib/data/looks"
import { listProducts, listProductsByIds } from "@lib/data/products"
import { getStorefrontSettings } from "@lib/data/storefront-settings"
import { getRegion, listRegions } from "@lib/data/regions"
import { toJsonLd } from "@lib/util/product-structured-data"
import { getStoreMediaMetadataForUrl } from "@lib/util/store-media-metadata"
import { getSiteOrigin, listCountryCodes, STORE_NAME } from "@lib/util/site"
import { buildRegionsReturnPolicies } from "@lib/util/store-policies"
import { HttpTypes } from "@medusajs/types"

function toLookbookProduct(
  product: HttpTypes.StoreProduct
): LookbookProduct {
  const thumbnail = product.thumbnail ?? null
  return {
    id: product.id,
    handle: product.handle ?? null,
    title: product.title,
    thumbnail,
    metadata: getStoreMediaMetadataForUrl(product.metadata, thumbnail),
    categories: (product.categories ?? []).map(({ id, name }) => ({
      id,
      name,
    })),
    options: product.options ?? [],
    variants: product.variants ?? [],
  }
}

export async function generateMetadata(props: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const { countryCode } = await props.params
  const [origin, regions] = await Promise.all([getSiteOrigin(), listRegions()])

  const homeUrl = `${origin}/${countryCode}`
  const title = `${STORE_NAME} — Elevated Intimates & Essentials`
  const description =
    "Seamless comfort, scalloped lace & satin sleepwear designed for everyday confidence. Discreet delivery across Kenya with M-Pesa & card checkout."

  return {
    title: { absolute: title },
    description,
    openGraph: {
      type: "website",
      locale: "en_KE",
      siteName: STORE_NAME,
      url: homeUrl,
      title,
      description,
      images: [
        {
          url: `${origin}/opengraph-image.jpg`,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [`${origin}/twitter-image.jpg`],
    },
    alternates: {
      canonical: homeUrl,
      languages: {
        ...Object.fromEntries(
          listCountryCodes(regions).map((code) => [
            `en-${code.toUpperCase()}`,
            `${origin}/${code}`,
          ])
        ),
        "x-default": origin,
      },
    },
  }
}

export default async function Home(props: {
  params: Promise<{ countryCode: string }>
}) {
  const params = await props.params

  const { countryCode } = params

  const [
    region,
    { collections },
    looks,
    origin,
    regions,
    settings,
    categories,
    promoBanners,
    { response: newArrivalsResponse },
  ] = await Promise.all([
    getRegion(countryCode),
    listCollections({ fields: "id, handle, title" }),
    listPublishedLooks(),
    getSiteOrigin(),
    listRegions(),
    getStorefrontSettings(),
    listCategories({
      fields: "id,name,handle,parent_category_id,metadata",
    }),
    getActiveContentBlocks("promo_banner"),
    listProducts({
      countryCode,
      queryParams: { limit: 50 },
    }),
  ])

  if (!collections || !region) {
    return null
  }

  const catalogProductsById = new Map(
    newArrivalsResponse.products.map((product) => [product.id, product])
  )
  const requiredLookProductIds = Array.from(
    new Set(looks.flatMap((look) => look.items.map((item) => item.product_id)))
  )
  const missingLookProductIds = requiredLookProductIds.filter(
    (id) => !catalogProductsById.has(id)
  )
  const extraLookProducts = missingLookProductIds.length
    ? await listProductsByIds({
        countryCode,
        productIds: missingLookProductIds,
        cache: "force-cache",
        revalidate: 60,
      })
    : []
  for (const product of extraLookProducts) {
    catalogProductsById.set(product.id, product)
  }
  const productsById = new Map(
    requiredLookProductIds
      .map((id) => catalogProductsById.get(id))
      .filter((product): product is HttpTypes.StoreProduct => Boolean(product))
      .map((product) => [product.id, toLookbookProduct(product)])
  )
  const lookbookLooks: LookbookLook[] = looks.map((look) => ({
    ...look,
    items: look.items.map((item) => {
      const product = productsById.get(item.product_id)
      if (!product) {
        throw new Error(
          `Look ${look.look_number} references missing product ${item.product_id}`
        )
      }
      return { ...item, product }
    }),
  }))

  const categoryRows: CategoryRow[] = (categories ?? [])
    .filter((category) => !category.parent_category_id)
    .map((category) => ({
      id: category.id,
      name: category.name,
      handle: category.handle,
      products: newArrivalsResponse.products.filter((product) =>
        product.categories?.some((candidate) => candidate.id === category.id)
      ),
    }))
    .filter((row) => row.products.length > 0)
    .slice(0, 4)

  const homeUrl = `${origin}/${countryCode}`
  const returnPolicies = buildRegionsReturnPolicies(regions)
  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: STORE_NAME,
      url: origin,
      ...(returnPolicies.length
        ? { hasMerchantReturnPolicy: returnPolicies }
        : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: STORE_NAME,
      url: homeUrl,
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: `${homeUrl}/search?q={search_term_string}`,
        },
        "query-input": "required name=search_term_string",
      },
    },
  ]

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toJsonLd(structuredData) }}
      />
      <LookbookStage looks={lookbookLooks} settings={settings} />
      <PromoBannersSection banners={promoBanners} />
      <CollectionShowcase categories={categories ?? []} />
      <NewArrivalsSection
        countryCode={countryCode}
        products={newArrivalsResponse.products.slice(0, 8)}
        editorialImageUrl={settings.homepage_editorial_image_url}
      />
      <CategoryProductRows countryCode={countryCode} rows={categoryRows} />
      <TrustStrip />
    </>
  )
}
