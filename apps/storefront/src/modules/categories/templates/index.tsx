import { notFound } from "next/navigation"
import { Suspense } from "react"

import InteractiveLink from "@modules/common/components/interactive-link"
import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"
import RefinementList from "@modules/store/components/refinement-list"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import PaginatedProducts from "@modules/store/templates/paginated-products"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { HttpTypes } from "@medusajs/types"
import { OptionValueIds } from "@lib/util/product-option-filters"

export default function CategoryTemplate({
  category,
  sortBy,
  page,
  countryCode,
  optionValueIds,
}: {
  category: HttpTypes.StoreProductCategory
  sortBy?: SortOptions
  page?: string
  countryCode: string
  optionValueIds?: OptionValueIds
}) {
  const pageNumber = page ? parseInt(page) : 1
  const sort = sortBy || "created_at"

  if (!category || !countryCode) notFound()

  const parents = [] as HttpTypes.StoreProductCategory[]

  const getParents = (category: HttpTypes.StoreProductCategory) => {
    if (category.parent_category) {
      parents.push(category.parent_category)
      getParents(category.parent_category)
    }
  }

  getParents(category)

  return (
    <div
      className="content-container flex flex-col gap-5 pb-32 pt-6 md:pb-16 md:pt-10"
      data-testid="category-container"
    >
      <div className="space-y-2 border-b border-line pb-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-muted">
          Collection
        </p>
        <div className="flex flex-wrap items-baseline gap-2">
          {parents &&
            parents.map((parent) => (
              <span key={parent.id} className="text-ink-muted">
                <LocalizedClientLink
                  className="mr-2 hover:text-ink"
                  href={`/categories/${parent.handle}`}
                  data-testid="sort-by-link"
                >
                  {parent.name}
                </LocalizedClientLink>
                /
              </span>
            ))}
          <h1
            data-testid="category-page-title"
            className="font-serif text-[32px] font-normal leading-[38px] text-ink md:text-[42px] md:leading-[48px]"
          >
            {category.name}
          </h1>
        </div>
        {category.description && (
          <p className="max-w-[42rem] text-[15px] leading-[22px] text-ink-muted">
            {category.description}
          </p>
        )}
      </div>

      <RefinementList
        sortBy={sort}
        data-testid="sort-by-container"
        hideOptionsPicker
      />

      <div className="w-full">
        {category.category_children?.length ? (
          <div className="mb-6 flex flex-wrap gap-2">
            {category.category_children?.map((c) => (
              <InteractiveLink key={c.id} href={`/categories/${c.handle}`}>
                {c.name}
              </InteractiveLink>
            ))}
          </div>
        ) : null}
        <Suspense
          fallback={
            <SkeletonProductGrid
              numberOfProducts={category.products?.length ?? 8}
            />
          }
        >
          <PaginatedProducts
            sortBy={sort}
            page={pageNumber}
            categoryId={category.id}
            countryCode={countryCode}
            optionValueIds={optionValueIds}
          />
        </Suspense>
      </div>
    </div>
  )
}
