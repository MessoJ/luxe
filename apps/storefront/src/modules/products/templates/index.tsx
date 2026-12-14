import React, { Suspense } from "react"

import { getProductPrice } from "@lib/util/get-product-price"
import { getStorefrontSettings } from "@lib/data/storefront-settings"
import MarketingEventTrigger from "@modules/marketing/components/marketing-event-trigger"
import VariantImageGallery from "@modules/products/components/image-gallery/variant-image-gallery"
import ProductActions from "@modules/products/components/product-actions"
import ProductTabs from "@modules/products/components/product-tabs"
import RelatedProducts from "@modules/products/components/related-products"
import ProductInfo from "@modules/products/templates/product-info"
import SkeletonRelatedProducts from "@modules/skeletons/templates/skeleton-related-products"
import { notFound } from "next/navigation"
import { HttpTypes } from "@medusajs/types"

type ProductTemplateProps = {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  countryCode: string
}

const ProductTemplate: React.FC<ProductTemplateProps> = async ({
  product,
  region,
  countryCode,
}) => {
  if (!product || !product.id) {
    return notFound()
  }

  const settings = await getStorefrontSettings().catch(() => null)
  const { cheapestPrice } = getProductPrice({ product })
  const viewValueKes = cheapestPrice?.calculated_price_number ?? 0
  const primaryCategory = product.categories?.[0]?.name ?? null

  return (
    <>
      <MarketingEventTrigger
        name="ViewContent"
        valueKes={viewValueKes}
        items={[
          {
            product_id: product.id,
            category: primaryCategory,
            quantity: 1,
            price_kes: viewValueKes,
          },
        ]}
      />
      <div
        className="mx-auto grid w-full max-w-[1280px] grid-cols-1 gap-0 px-0 pb-10 md:grid-cols-[minmax(0,1.15fr)_minmax(360px,0.85fr)] md:gap-10 md:px-10 md:pb-16 md:pt-8"
        data-testid="product-container"
      >
        <div className="relative w-full">
          <VariantImageGallery product={product} />
        </div>
        <div className="flex flex-col gap-5 px-4 pt-6 md:sticky md:top-24 md:self-start md:px-0 md:pt-2">
          <ProductInfo product={product} />
          <ProductActions
            product={product}
            region={region}
            show3dTryOn={settings?.show_3d_tryon ?? true}
            defaultSkinTone={settings?.mannequin_skin_tone ?? "warm-brown"}
          />
          {product.metadata?.hygiene_sealed === true ? (
            <p className="rounded-tile bg-surface-muted px-4 py-3 text-[13px] leading-[18px] text-ink">
              This item is delivered with a protective hygiene seal.
            </p>
          ) : null}
          <ProductTabs product={product} />
        </div>
      </div>
      <div
        className="content-container my-12 pb-28 md:my-24 md:pb-14"
        data-testid="related-products-container"
      >
        <Suspense fallback={<SkeletonRelatedProducts />}>
          <RelatedProducts product={product} countryCode={countryCode} />
        </Suspense>
      </div>
    </>
  )
}

export default ProductTemplate
