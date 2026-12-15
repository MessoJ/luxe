"use client"

import { addToCart, retrieveCart } from "@lib/data/cart"
import { syncCartAttribution, trackMarketingEvent } from "@lib/marketing/tracker"
import { useProductVariantSelection } from "@lib/hooks/use-product-variant-selection"
import { getProductPrice } from "@lib/util/get-product-price"
import { notifyCartUpdated } from "@lib/util/cart-events"
import { formatCustomerError } from "@lib/util/checkout-error"
import { HttpTypes } from "@medusajs/types"
import ErrorMessage from "@modules/checkout/components/error-message"
import { Button } from "@modules/common/components/ui"
import Divider from "@modules/common/components/divider"
import CartSheet from "@modules/cart/components/cart-sheet"
import PhotorealisticFitPreview from "@modules/products/components/photorealistic-fit-preview"
import OptionSelect from "@modules/products/components/product-actions/option-select"
import SizeGuide from "@modules/products/components/size-guide"
import {
  extractProductCarouselImages,
  hasVerified360FitAssets,
  resolveColorHex,
  resolveProductGarment3d,
  toFitPreviewCategory,
  type FitPreviewSizeTier,
  type MannequinSkinTone,
} from "@lib/3d/garment-config"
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
  show3dTryOn?: boolean
  defaultSkinTone?: MannequinSkinTone
}

export default function ProductActions({
  product,
  disabled,
  show3dTryOn = true,
  defaultSkinTone = "warm-brown",
}: ProductActionsProps) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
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

  const {
    orderedOptions,
    selections: options,
    selectOption: setOptionValue,
    selectedVariant,
    isValidVariant,
    inStock,
    availableOptionValues,
    activeColor,
    selectedSizeValues,
    activeSizeTier: derivedOptionSize,
    variantSummary,
    missingOptionPrompt,
  } = useProductVariantSelection({
    product,
    initialVariantId: variantIdFromUrl,
  })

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

  const garment3d = useMemo(
    () => resolveProductGarment3d(product),
    [product],
  )
  const activeColorName = activeColor || "Black"
  const activeColorHex = resolveColorHex(
    activeColorName,
    garment3d.color_overrides,
  )
  const fitPieces = useMemo(
    () => [
      {
        productId: product.id,
        label: product.title ?? "Piece",
        category: toFitPreviewCategory(garment3d.coverage),
        fitSilhouette: garment3d.fit_silhouette,
        fabric: garment3d.fabric,
        colorName: activeColorName,
        colorHex: activeColorHex,
      },
    ],
    [
      activeColorHex,
      activeColorName,
      garment3d.coverage,
      garment3d.fabric,
      garment3d.fit_silhouette,
      product.id,
      product.title,
    ],
  )
  const fitCategory = toFitPreviewCategory(garment3d.coverage)
  const [manualBodySize, setManualBodySize] = useState<
    FitPreviewSizeTier | undefined
  >(undefined)
  const selectedBodySize =
    selectedSizeValues.length > 0
      ? derivedOptionSize
      : (manualBodySize ?? "m")
  const fallbackImages = useMemo(
    () => extractProductCarouselImages(product, activeColorName),
    [activeColorName, product],
  )
  const { variantPrice, cheapestPrice } = useMemo(
    () => getProductPrice({ product, variantId: selectedVariant?.id }),
    [product, selectedVariant?.id],
  )
  const ctaPrice =
    variantPrice?.calculated_price ?? cheapestPrice?.calculated_price ?? null
  const hasHuman360 =
    show3dTryOn &&
    garment3d.enabled &&
    garment3d.fit_silhouette !== "none" &&
    hasVerified360FitAssets({
      productId: product.id,
      productSlug: product.handle ?? product.id,
      fitSilhouette: garment3d.fit_silhouette,
      fabric: garment3d.fabric,
      category: fitCategory,
      selectedColor: activeColorName,
      selectedSizeTier: selectedBodySize,
      pieces: fitPieces,
    })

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
        void syncCartAttribution(updatedCart.id)
        const priceKes =
          selectedVariant.calculated_price?.calculated_amount ?? 0
        trackMarketingEvent({
          name: "AddToCart",
          value_kes: Number(priceKes) || 0,
          items: [
            {
              product_id: product.id,
              category: product.categories?.[0]?.name ?? null,
              quantity: 1,
              price_kes: Number(priceKes) || 0,
            },
          ],
        })
      }
    } catch (error) {
      setAddError(
        formatCustomerError(
          error,
          "We couldn't add this piece to your bag. Please choose your size and try again.",
          "cart",
        ),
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
            {hasHuman360 ? (
              <div className="mb-5">
                <PhotorealisticFitPreview
                  productId={product.id}
                  productSlug={product.handle ?? product.id}
                  fitSilhouette={garment3d.fit_silhouette}
                  category={fitCategory}
                  selectedColor={activeColorName}
                  selectedSkinTone={defaultSkinTone}
                  selectedBodySize={selectedBodySize}
                  onBodySizeChange={setManualBodySize}
                  fabric={garment3d.fabric}
                  pieces={fitPieces}
                  fallbackImages={fallbackImages}
                  hideIfNo360
                  data-testid="pdp-mannequin-3d"
                />
              </div>
            ) : null}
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
                {orderedOptions.map((option) => (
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
                ))}
                <Divider />
              </div>
            )}
          </div>

          <ProductPrice product={product} variant={selectedVariant} />

          <ErrorMessage error={addError} context="cart" />
          <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface px-4 pb-[calc(var(--safe-bottom)+12px)] pt-3 md:static md:inset-auto md:mt-2 md:border-0 md:bg-transparent md:px-0 md:pb-0 md:pt-0">
            <div className="mx-auto flex max-w-[640px] items-center justify-between gap-3 md:block md:max-w-none">
              <div className="min-w-0 flex-1 md:hidden">
                <ProductPrice product={product} variant={selectedVariant} />
                <p
                  data-testid="pdp-sticky-summary"
                  className="mt-0.5 truncate text-xs leading-4 text-ink-muted"
                >
                  {missingOptionPrompt
                    ? missingOptionPrompt
                    : variantSummary
                      ? `${variantSummary} · Delivery options at checkout`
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
                className="min-h-12 w-auto shrink-0 rounded-pill bg-ink px-5 text-[14px] font-semibold text-ink-inverse focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink md:w-full md:px-6 md:text-[15px]"
                isLoading={isAdding}
                data-testid="add-product-button"
              >
                {missingOptionPrompt
                  ? missingOptionPrompt === "This size is unavailable"
                    ? "Unavailable"
                    : missingOptionPrompt
                  : `Add to bag${ctaPrice ? ` · ${ctaPrice}` : ""}`}
              </Button>
            </div>
          </div>
        </form>
      </div>
      {addedCart ? (
        <CartSheet
          cart={addedCart}
          onClose={() => setAddedCart(null)}
          openOnDesktop
        />
      ) : null}
    </>
  )
}
