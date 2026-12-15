"use client"

import { Table, Text } from "@modules/common/components/ui"
import { updateLineItem } from "@lib/data/cart"
import { notifyCartUpdated } from "@lib/util/cart-events"
import { formatCustomerError } from "@lib/util/checkout-error"
import { HttpTypes } from "@medusajs/types"
import CartItemSelect from "@modules/cart/components/cart-item-select"
import ErrorMessage from "@modules/checkout/components/error-message"
import DeleteButton from "@modules/common/components/delete-button"
import LineItemOptions from "@modules/common/components/line-item-options"
import LineItemPrice from "@modules/common/components/line-item-price"
import LineItemUnitPrice from "@modules/common/components/line-item-unit-price"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Spinner from "@modules/common/icons/spinner"
import Thumbnail from "@modules/products/components/thumbnail"
import { useState } from "react"

type ItemProps = {
  item: HttpTypes.StoreCartLineItem
  type?: "full" | "preview" | "sheet"
  currencyCode: string
  compareAtPrice?: number
}

const Item = ({
  item,
  type = "full",
  currencyCode,
  compareAtPrice,
}: ItemProps) => {
  const [updating, setUpdating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const changeQuantity = async (quantity: number) => {
    setError(null)
    setUpdating(true)

    try {
      await updateLineItem({
        lineId: item.id,
        quantity,
      })
      notifyCartUpdated()
    } catch (err) {
      setError(
        formatCustomerError(
          err,
          "We couldn't update that quantity right now. Please try again.",
          "cart",
        ),
      )
    } finally {
      setUpdating(false)
    }
  }

  if (type === "sheet") {
    return (
      <article
        className="grid grid-cols-[76px_minmax(0,1fr)] gap-3 border-b border-line py-4"
        data-testid="cart-item"
      >
        <LocalizedClientLink
          href={`/products/${item.product_handle}`}
          prefetch={false}
        >
          <Thumbnail
            thumbnail={item.thumbnail}
            images={item.variant?.product?.images}
            mediaMetadata={item.product?.metadata}
            mediaUse="cartThumbnail"
            size="square"
            loading="eager"
          />
        </LocalizedClientLink>
        <div className="flex min-w-0 flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <Text className="truncate text-[15px] font-semibold leading-[20px] text-ink">
                {item.product_title}
              </Text>
              <LineItemOptions variant={item.variant} />
              {typeof item.metadata?.bundle_title === "string" ? (
                <p className="text-xs leading-4 text-ink-muted">
                  {item.metadata.bundle_title}
                </p>
              ) : null}
            </div>
            <div className="shrink-0 whitespace-nowrap text-right">
              <LineItemPrice
                item={item}
                style="tight"
                currencyCode={currencyCode}
              />
            </div>
          </div>
          <div className="flex items-center justify-between">
            <CartItemSelect
              quantity={item.quantity}
              onChange={changeQuantity}
              disabled={updating}
            />
            <DeleteButton id={item.id} />
            {updating ? <Spinner /> : null}
          </div>
          <ErrorMessage
            error={error}
            context="cart"
            data-testid="product-error-message"
          />
        </div>
      </article>
    )
  }

  if (type === "preview") {
    return (
      <article
        className="grid grid-cols-[64px_minmax(0,1fr)] items-start gap-3 border-b border-line py-4"
        data-testid="product-row"
      >
        <LocalizedClientLink
          href={`/products/${item.product_handle}`}
          prefetch={false}
          className="w-16 shrink-0"
        >
          <Thumbnail
            thumbnail={item.thumbnail}
            images={item.variant?.product?.images}
            mediaMetadata={item.product?.metadata}
            mediaUse="cartThumbnail"
            size="square"
            loading="lazy"
          />
        </LocalizedClientLink>
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
          <div className="min-w-0">
            <Text
              className="line-clamp-2 break-normal text-[14px] font-semibold leading-5 text-ink"
              data-testid="product-title"
            >
              {item.product_title}
            </Text>
            <LineItemOptions
              variant={item.variant}
              data-testid="product-variant"
            />
            <p className="mt-2 text-xs leading-4 text-ink-muted">
              Unit price · Qty {item.quantity}
            </p>
            <LineItemUnitPrice
              item={item}
              style="tight"
              currencyCode={currencyCode}
              compareAtPrice={compareAtPrice}
            />
          </div>
          <div className="shrink-0 text-right">
            <p className="text-xs leading-4 text-ink-muted">Line total</p>
            <LineItemPrice
              item={item}
              style="tight"
              currencyCode={currencyCode}
              compareAtPrice={compareAtPrice}
            />
          </div>
        </div>
      </article>
    )
  }

  return (
    <Table.Row className="w-full" data-testid="product-row">
      <Table.Cell className="!pl-0 p-4 w-24">
        <LocalizedClientLink
          href={`/products/${item.product_handle}`}
          prefetch={false}
          className="flex small:w-24 w-12"
        >
          <Thumbnail
            thumbnail={item.thumbnail}
            images={item.variant?.product?.images}
            mediaMetadata={item.product?.metadata}
            mediaUse="cartThumbnail"
            size="square"
            loading="eager"
          />
        </LocalizedClientLink>
      </Table.Cell>

      <Table.Cell className="text-left">
        <Text
          className="txt-medium-plus text-ui-fg-base"
          data-testid="product-title"
        >
          {item.product_title}
        </Text>
        <LineItemOptions variant={item.variant} data-testid="product-variant" />
      </Table.Cell>

      {type === "full" && (
        <Table.Cell>
          <div className="flex items-center gap-3">
            <DeleteButton id={item.id} data-testid="product-delete-button" />
            <CartItemSelect
              quantity={item.quantity}
              onChange={changeQuantity}
              disabled={updating}
            />
            {updating && <Spinner />}
          </div>
          <ErrorMessage
            error={error}
            context="cart"
            data-testid="product-error-message"
          />
        </Table.Cell>
      )}

      {type === "full" && (
        <Table.Cell className="hidden small:table-cell">
          <LineItemUnitPrice
            item={item}
            style="tight"
            currencyCode={currencyCode}
          />
        </Table.Cell>
      )}

      <Table.Cell className="!pr-0">
        <span className="!pr-0">
          <LineItemPrice
            item={item}
            style="tight"
            currencyCode={currencyCode}
          />
        </span>
      </Table.Cell>
    </Table.Row>
  )
}

export default Item
