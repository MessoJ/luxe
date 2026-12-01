import React, { Suspense } from "react"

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

const ProductTemplate: React.FC<ProductTemplateProps> = ({
  product,
  region,
  countryCode,
}) => {
  if (!product || !product.id) {
    return notFound()
  }

  return (
    <>
      <div
        className="mx-auto grid w-full max-w-[1280px] grid-cols-1 gap-0 px-0 pb-[calc(var(--dock-height)+var(--safe-bottom)+24px)] md:grid-cols-[minmax(0,1.15fr)_minmax(360px,0.85fr)] md:gap-10 md:px-10 md:pb-16 md:pt-8"
        data-testid="product-container"
      >
        <div className="relative w-full">
          <VariantImageGallery product={product} />
        </div>
        <div className="flex flex-col gap-6 px-4 pt-6 md:sticky md:top-24 md:self-start md:px-0 md:pt-2">
          <ProductInfo product={product} />
          <ProductActions product={product} region={region} />
          {product.metadata?.hygiene_sealed === true ? (
            <p className="rounded-tile bg-surface-muted px-4 py-3 text-[13px] leading-[18px] text-ink">
              This item is delivered with a hygiene seal.
            </p>
          ) : null}
          <div className="flex items-center justify-between gap-4 rounded-tile bg-surface-muted px-4 py-4">
            <span className="text-[13px] font-semibold leading-[18px] text-ink">
              Delivery &amp; returns
            </span>
            <div className="flex gap-4 text-[13px] leading-[18px]">
              <a
                href={`/${countryCode}/shipping`}
                className="text-ink underline underline-offset-4"
              >
                Delivery
              </a>
              <a
                href={`/${countryCode}/returns`}
                className="text-ink underline underline-offset-4"
              >
                Returns
              </a>
            </div>
          </div>
          <ProductTabs product={product} />
        </div>
      </div>
      <div
        className="content-container my-16 small:my-32"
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
