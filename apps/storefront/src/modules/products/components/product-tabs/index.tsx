"use client"

import Accordion from "./accordion"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

type ProductTabsProps = {
  product: HttpTypes.StoreProduct
}

const ProductTabs = ({ product }: ProductTabsProps) => {
  const tabs = [
    {
      label: "Product Information",
      component: <ProductInfoTab product={product} />,
    },
    {
      label: "Shipping & Returns",
      component: <ShippingInfoTab />,
    },
  ]

  return (
    <div className="w-full">
      <Accordion type="multiple">
        {tabs.map((tab, i) => (
          <Accordion.Item
            key={i}
            title={tab.label}
            headingSize="medium"
            value={tab.label}
          >
            {tab.component}
          </Accordion.Item>
        ))}
      </Accordion>
    </div>
  )
}

const ProductInfoTab = ({ product }: ProductTabsProps) => {
  const categoryText =
    product.categories?.map((cat) => cat.name).filter(Boolean).join(", ") ||
    "Intimates & Loungewear"
  const fabricNote =
    product.material ||
    (/lace/i.test(product.title ?? "")
      ? "Delicate floral lace & breathable mesh lining"
      : /satin/i.test(product.title ?? "")
        ? "Silky charmeuse satin weave"
        : /tartan/i.test(product.title ?? "")
          ? "Brushed woven flannel cotton blend"
          : /cotton|modal|rib/i.test(product.title ?? "")
            ? "Breathable combed cotton / soft modal blend"
            : "Second-skin laser-cut microfiber with cotton gusset")

  return (
    <div className="space-y-2.5 py-4 text-[13px] leading-[19px] text-ink-muted">
      <p>
        <span className="font-semibold text-ink">Collection: </span>
        {categoryText}
      </p>
      <p>
        <span className="font-semibold text-ink">Fabric feel: </span>
        {fabricNote}
      </p>
      <p>
        <span className="font-semibold text-ink">Care: </span>
        Hand wash cool with mild detergent, reshape flat, and line dry.
      </p>
      {product.origin_country ? (
        <p>
          <span className="font-semibold text-ink">Origin: </span>
          {product.origin_country}
        </p>
      ) : null}
    </div>
  )
}

const ShippingInfoTab = () => {
  return (
    <div className="flex flex-col gap-4 py-5 text-[13px] leading-[18px] text-ink-muted">
      <p>Available delivery options and prices are shown at checkout.</p>
      <div className="flex flex-wrap gap-4">
        <LocalizedClientLink href="/shipping" className="text-ink underline underline-offset-4">
          Delivery information
        </LocalizedClientLink>
        <LocalizedClientLink href="/returns" className="text-ink underline underline-offset-4">
          Return policy
        </LocalizedClientLink>
      </div>
    </div>
  )
}

export default ProductTabs
