"use client"

import { addToCart, retrieveCart } from "@lib/data/cart"
import { notifyCartUpdated } from "@lib/util/cart-events"
import { getAvailableOptionValues, isVariantInStock } from "@lib/util/inventory"
import { HttpTypes } from "@medusajs/types"
import { Button } from "@modules/common/components/ui"
import Divider from "@modules/common/components/divider"
import CartSheet from "@modules/cart/components/cart-sheet"
import OptionSelect from "@modules/products/components/product-actions/option-select"
import SizeGuide from "@modules/products/components/size-guide"
import { isEqual } from "lodash"
import { useParams, usePathname, useSearchParams } from "next/navigation"
import {
  FormEvent,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react"
import ProductPrice from "../product-price"

const subscribeToHydration = () => () => {}
const getClientHydration = () => true
const getServerHydration = () => false

type ProductActionsProps = {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  disabled?: boolean
}

const optionsAsKeymap = (
  variantOptions: HttpTypes.StoreProductVariant["options"],
) => {
  return variantOptions?.reduce((acc: Record<string, string>, varopt) => {
    if (varopt.option_id) acc[varopt.option_id] = varopt.value
    return acc
  }, {})
}

export default function ProductActions({
  product,
  disabled,
}: ProductActionsProps) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [selection, setSelection] = useState<{
    productId: string
    options: Record<string, string | undefined>
  } | null>(null)
  const [isAdding, setIsAdding] = useState(false)
  const [addError, setAddError] = useState<string | null>(null)
  const [addedCart, setAddedCart] = useState<HttpTypes.StoreCart | null>(null)
  const countryCode = useParams().countryCode as string
  const isHydrated = useSyncExternalStore(
    subscribeToHydration,
    getClientHydration,
    getServerHydration,
  )
  const variantIdFromUrl = isHydrated ? searchParams.get("v_id") : null

  const urlVariant = product.variants?.find(
    (variant) => variant.id === variantIdFromUrl,
  )
  const initialOptions = optionsAsKeymap(urlVariant?.options ?? null) ?? {}
  const options =
    selection?.productId === product.id ? selection.options : initialOptions

  const selectedVariant = useMemo(() => {
    if (!product.variants || product.variants.length === 0) {
      return
    }

    return product.variants.find((v) => {
      const variantOptions = optionsAsKeymap(v.options)
      return isEqual(variantOptions, options)
    })
  }, [product.variants, options])

  const availableOptionValues = useMemo(
    () =>
      new Map(
        (product.options ?? []).map((option) => [
          option.id,
          getAvailableOptionValues(product.variants, options, option.id),
        ]),
      ),
    [product.options, product.variants, options],
  )

  // update the options when a variant is selected
  const setOptionValue = (optionId: string, value: string) => {
    setSelection((previous) => ({
      productId: product.id,
      options: {
        ...(previous?.productId === product.id
          ? previous.options
          : initialOptions),
        [optionId]: value,
      },
    }))
  }

  //check if the selected options produce a valid variant
  const isValidVariant = useMemo(() => {
    return product.variants?.some((v) => {
      const variantOptions = optionsAsKeymap(v.options)
      return isEqual(variantOptions, options)
    })
  }, [product.variants, options])

  useEffect(() => {
    if (!isHydrated) {
      return
    }

    const params = new URLSearchParams(searchParams)
    const value = isValidVariant ? selectedVariant?.id : null

    if (params.get("v_id") === value) {
      return
    }

    if (value) {
      params.set("v_id", value)
    } else {
      params.delete("v_id")
    }

    const query = params.toString()
    window.history.replaceState(
      null,
      "",
      query ? `${pathname}?${query}` : pathname,
    )
  }, [
    isHydrated,
    isValidVariant,
    pathname,
    product.id,
    searchParams,
    selectedVariant,
  ])

  const inStock = useMemo(
    () => isVariantInStock(selectedVariant),
    [selectedVariant],
  )

  // add the selected variant to the cart
  const handleAddToCart = async () => {
    if (!selectedVariant?.id || !inStock || !isValidVariant) return

    setAddError(null)
    setIsAdding(true)

    try {
      await addToCart({
        variantId: selectedVariant.id,
        quantity: 1,
        countryCode,
      })
      notifyCartUpdated()
      const updatedCart = await retrieveCart(undefined, undefined, {
        cache: "no-store",
      })
      if (!updatedCart?.items?.length) {
        setAddError(
          "Your piece was added, but your bag could not be displayed. Please reload to review it.",
        )
      } else {
        setAddedCart(updatedCart)
      }
    } catch (error) {
      setAddError(
        error instanceof Error
          ? error.message
          : "Your bag was not updated. Try adding this size again.",
      )
    } finally {
      setIsAdding(false)
    }
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    handleAddToCart()
  }

  return (
    <>
      <div className="flex flex-col gap-y-5">
        <form
          method="post"
          action={`/${countryCode}/cart/add`}
          onSubmit={handleSubmit}
          className="flex flex-col gap-y-5 pb-[calc(var(--dock-height)+var(--safe-bottom)+24px)] md:pb-0"
          {...{
            toolname: "add_to_cart",
            tooldescription:
              "Add the selected product variant to the shopping cart",
          }}
        >
          <input type="hidden" name="product_id" value={product.id} />
          <input
            type="hidden"
            name="variant_id"
            value={isValidVariant ? (selectedVariant?.id ?? "") : ""}
          />
          <input type="hidden" name="quantity" value="1" />
          <div>
            {(product.variants?.length ?? 0) > 1 && (
              <div className="flex flex-col gap-y-5">
                {(product.options ?? []).some((option) =>
                  ["band", "cup"].includes(option.title?.toLowerCase() ?? ""),
                ) ? (
                  <div className="flex items-center justify-between">
                    <span className="text-[15px] font-semibold leading-[22px] text-ink">
                      Size
                    </span>
                    <SizeGuide />
                  </div>
                ) : null}
                {[...(product.options || [])]
                  .sort((left, right) => {
                    const order = (title: string) => {
                      const normalized = title.toLowerCase()
                      if (normalized === "color" || normalized === "colour")
                        return 0
                      if (normalized === "band") return 1
                      if (normalized === "cup") return 2
                      return 3
                    }
                    return order(left.title ?? "") - order(right.title ?? "")
                  })
                  .map((option) => {
                    return (
                      <div key={option.id}>
                        <OptionSelect
                          option={option}
                          current={options[option.id]}
                          updateOption={setOptionValue}
                          title={option.title ?? ""}
                          name={`options[${option.id}]`}
                          availableValues={availableOptionValues.get(option.id)}
                          data-testid="product-options"
                          disabled={!!disabled || isAdding}
                        />
                      </div>
                    )
                  })}
                <Divider />
              </div>
            )}
          </div>

          <ProductPrice product={product} variant={selectedVariant} />

          {addError ? (
            <p className="text-[13px] leading-[18px] text-danger" role="alert">
              {addError}
            </p>
          ) : null}
          <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface px-4 pb-[calc(var(--safe-bottom)+12px)] pt-3 md:static md:inset-auto md:mt-2 md:border-0 md:bg-transparent md:px-0 md:pb-0 md:pt-0">
            <div className="mx-auto flex max-w-[640px] items-center gap-3 md:block md:max-w-none">
              <div className="min-w-0 flex-1 md:hidden">
                <ProductPrice product={product} variant={selectedVariant} />
                <p className="mt-1 text-xs leading-4 text-ink-muted">
                  {!selectedVariant || !isValidVariant
                    ? "Select a size"
                    : !inStock
                      ? "This size is unavailable"
                      : "Delivery options at checkout"}
                </p>
              </div>
              <Button
                type="submit"
                disabled={
                  !inStock ||
                  !selectedVariant ||
                  !!disabled ||
                  isAdding ||
                  !isValidVariant
                }
                variant="primary"
                className="min-h-12 w-full min-w-40 rounded-pill bg-ink px-6 text-[15px] font-semibold text-ink-inverse focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink md:min-w-0"
                isLoading={isAdding}
                data-testid="add-product-button"
              >
                {!selectedVariant || !isValidVariant
                  ? "Select a size"
                  : !inStock
                    ? "Unavailable"
                    : "Add to bag"}
              </Button>
            </div>
          </div>
        </form>
      </div>
      {addedCart ? (
        <CartSheet cart={addedCart} onClose={() => setAddedCart(null)} />
      ) : null}
    </>
  )
}
