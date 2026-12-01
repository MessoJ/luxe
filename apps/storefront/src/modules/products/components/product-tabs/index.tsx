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
  return (
    <div className="space-y-3 py-5 text-[13px] leading-[18px] text-ink-muted">
      {product.material ? (
        <p>
          <span className="font-semibold text-ink">Material: </span>
          {product.material}
        </p>
      ) : null}
      {product.origin_country ? (
        <p>
          <span className="font-semibold text-ink">Made in: </span>
          {product.origin_country}
        </p>
      ) : null}
      {!product.material && !product.origin_country ? (
        <p>Product details are not available yet.</p>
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
