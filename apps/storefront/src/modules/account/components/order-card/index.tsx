import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Button } from "@modules/common/components/ui"
import Thumbnail from "@modules/products/components/thumbnail"
import { useMemo } from "react"

type OrderCardProps = {
  order: HttpTypes.StoreOrder
}

const OrderCard = ({ order }: OrderCardProps) => {
  const numberOfLines = useMemo(() => {
    return (
      order.items?.reduce((acc, item) => {
        return acc + item.quantity
      }, 0) ?? 0
    )
  }, [order])

  const numberOfProducts = useMemo(() => {
    return order.items?.length ?? 0
  }, [order])

  return (
    <div
      className="flex flex-col gap-4 rounded-card border border-line bg-canvas p-5"
      data-testid="order-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
        <div>
          <span className="font-serif text-[20px] font-normal leading-6 text-ink">
            Order #<span data-testid="order-display-id">{order.display_id}</span>
          </span>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-muted">
            <span data-testid="order-created-at">
              {new Date(order.created_at).toDateString()}
            </span>
            <span aria-hidden="true">·</span>
            <span>{`${numberOfLines} ${
              numberOfLines > 1 ? "items" : "item"
            }`}</span>
          </div>
        </div>
        <span
          className="text-[16px] font-semibold tabular-nums text-ink"
          data-testid="order-amount"
        >
          {convertToLocale({
            amount: order.total,
            currency_code: order.currency_code,
          })}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-4 small:grid-cols-4">
        {order.items?.slice(0, 3).map((i) => {
          return (
            <div
              key={i.id}
              className="flex flex-col gap-y-2"
              data-testid="order-item"
            >
              <Thumbnail thumbnail={i.thumbnail} images={[]} size="full" />
              <div className="flex items-center justify-between gap-1 text-[13px] text-ink-muted">
                <span
                  className="truncate font-medium text-ink"
                  data-testid="item-title"
                >
                  {i.title}
                </span>
                <span className="shrink-0 tabular-nums">
                  x<span data-testid="item-quantity">{i.quantity}</span>
                </span>
              </div>
            </div>
          )
        })}
        {numberOfProducts > 4 && (
          <div className="flex h-full w-full flex-col items-center justify-center rounded-tile border border-line bg-surface p-3 text-center">
            <span className="text-[14px] font-semibold text-ink">
              + {numberOfLines - 4}
            </span>
            <span className="text-[12px] text-ink-muted">more</span>
          </div>
        )}
      </div>

      <div className="flex justify-end border-t border-line pt-3">
        <LocalizedClientLink href={`/account/orders/details/${order.id}`}>
          <Button
            data-testid="order-details-link"
            variant="secondary"
            className="h-10 rounded-pill border border-line bg-surface px-4 text-[13px] font-medium text-ink hover:bg-elevated"
          >
            See details
          </Button>
        </LocalizedClientLink>
      </div>
    </div>
  )
}

export default OrderCard
