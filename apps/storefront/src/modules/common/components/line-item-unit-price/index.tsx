import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import { clx } from "@modules/common/components/ui"

type LineItemUnitPriceProps = {
  item: HttpTypes.StoreCartLineItem | HttpTypes.StoreOrderLineItem
  style?: "default" | "tight"
  currencyCode: string
  compareAtPrice?: number
}

const LineItemUnitPrice = ({
  item,
  style = "default",
  currencyCode,
  compareAtPrice,
}: LineItemUnitPriceProps) => {
  const total = item.total ?? 0
  const quantity = Math.max(item.quantity ?? 1, 1)
  const originalUnitPrice = Math.max(
    (item.original_total ?? 0) / quantity,
    compareAtPrice ?? 0,
  )
  const currentUnitPrice = total / quantity
  const hasReducedPrice = currentUnitPrice < originalUnitPrice

  const percentage_diff = Math.round(
    ((originalUnitPrice - currentUnitPrice) / originalUnitPrice) * 100
  )

  return (
    <div className="flex flex-col text-ui-fg-muted justify-center h-full">
      {hasReducedPrice && (
        <>
          <p>
            {style === "default" && (
              <span className="text-ui-fg-muted">Original: </span>
            )}
            <span
              className="line-through"
              data-testid="product-unit-original-price"
            >
              {convertToLocale({
                amount: originalUnitPrice,
                currency_code: currencyCode,
              })}
            </span>
          </p>
          {style === "default" && (
            <span className="text-ui-fg-interactive">-{percentage_diff}%</span>
          )}
        </>
      )}
      <span
        className={clx("text-base-regular", {
          "text-ui-fg-interactive": hasReducedPrice,
        })}
        data-testid="product-unit-price"
      >
        {convertToLocale({
          amount: currentUnitPrice,
          currency_code: currencyCode,
        })}
      </span>
    </div>
  )
}

export default LineItemUnitPrice
