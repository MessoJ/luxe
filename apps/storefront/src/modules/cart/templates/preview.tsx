"use client"

import { HttpTypes } from "@medusajs/types"
import { clx } from "@modules/common/components/ui"

import Item from "@modules/cart/components/item"

type ItemsTemplateProps = {
  cart: HttpTypes.StoreCart
  compareAtPrices: Record<string, number>
}

const ItemsPreviewTemplate = ({
  cart,
  compareAtPrices,
}: ItemsTemplateProps) => {
  const items = cart.items
  const hasOverflow = items && items.length > 4
  const sortedItems = [...(items ?? [])].sort((a, b) =>
    (a.created_at ?? "") > (b.created_at ?? "") ? -1 : 1
  )

  return (
    <div
      className={clx({
        "pl-[1px] overflow-y-scroll overflow-x-hidden no-scrollbar max-h-[420px]":
          hasOverflow,
      })}
      data-testid="items-table"
    >
      {sortedItems.map((item) => (
        <Item
          key={item.id}
          item={item}
          type="preview"
          currencyCode={cart.currency_code}
          compareAtPrice={
            item.variant_id || item.variant?.id
              ? compareAtPrices[item.variant_id ?? item.variant?.id ?? ""]
              : undefined
          }
        />
      ))}
    </div>
  )
}

export default ItemsPreviewTemplate
