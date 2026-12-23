"use client"

import type { HttpTypes } from "@medusajs/types"
import { useEffect, useMemo, useState } from "react"
import { Check, X } from "lucide-react"
import { motion, useReducedMotion } from "motion/react"
import { Drawer } from "vaul"

import { addToCart, retrieveCart } from "@lib/data/cart"
import { syncCartAttribution, trackMarketingEvent } from "@lib/marketing/tracker"
import { useProductVariantSelection } from "@lib/hooks/use-product-variant-selection"
import { notifyCartUpdated } from "@lib/util/cart-events"
import { formatCustomerError } from "@lib/util/checkout-error"
import { isVariantInStock } from "@lib/util/inventory"
import { getProductPrice } from "@lib/util/get-product-price"
import { convertToLocale } from "@lib/util/money"
import { getStoreMediaMetadataForUrl } from "@lib/util/store-media-metadata"
import {
  extractProductCarouselImages,
  hasVerified360FitAssets,
  resolveColorHex,
  resolveProductGarment3d,
  toFitPreviewCategory,
} from "@lib/3d/garment-config"
import dynamic from "next/dynamic"
import CartSheet from "@modules/cart/components/cart-sheet"
import ErrorMessage from "@modules/checkout/components/error-message"
import StoreMediaImage from "@modules/common/components/store-media-image"
import { Button } from "@modules/common/components/ui"
import OptionSelect from "@modules/products/components/product-actions/option-select"

const PhotorealisticFitPreview = dynamic(
  () => import("@modules/products/components/photorealistic-fit-preview"),
  {
    ssr: false,
    loading: () => (
      <div className="aspect-[4/5] max-h-[132px] w-[100px] animate-pulse rounded-tile bg-[#19120F]" />
    ),
  }
)

export type QuickAddSheetProps = {
  countryCode: string
  onOpenChange: (open: boolean) => void
  open: boolean
  product: HttpTypes.StoreProduct
}

function getPreviewImageUrl(
  product: HttpTypes.StoreProduct,
  options: HttpTypes.StoreProductOption[],
  selections: Record<string, string>
): string | null {
  const variants = product.variants ?? []
  const matchingVariant = variants.find((variant) =>
    options.every((option) => {
      const selected = selections[option.id]
      if (!selected) return true
      return variant.options?.some(
        (value) => value?.option_id === option.id && value.value === selected
      )
    })
  )
  const variantWithImage = matchingVariant as
    | (HttpTypes.StoreProductVariant & {
        images?: { url?: string | null }[] | null
      })
    | undefined
  const variantImage = variantWithImage?.images?.[0]?.url
  if (variantImage) {
    return variantImage
  }

  const colorOption = options.find((option) =>
    /^(color|colour)$/i.test(option.title)
  )
  const selectedColor = colorOption ? selections[colorOption.id] : undefined
  if (selectedColor && product.images?.length) {
    const slug = selectedColor.toLowerCase().replace(/\s+/g, "-")
    const colorMatched = product.images.find((image) =>
      image.url?.toLowerCase().includes(slug)
    )
    if (colorMatched?.url) {
      return colorMatched.url
    }
  }

  return product.thumbnail ?? product.images?.[0]?.url ?? null
}

const COLOR_HEX: Record<string, string> = {
  black: "#111111",
  "midnight black": "#111111",
  cocoa: "#6F4E37",
  espresso: "#3D2B1F",
  caramel: "#B87333",
  nude: "#C9A287",
  "warm nude": "#C9A287",
  ivory: "#F5F0E6",
  champagne: "#E8D6B2",
  blush: "#D98D94",
  "dusty rose": "#C97A86",
  burgundy: "#800020",
  "crimson tartan": "#8B1E2D",
  "heather grey": "#A7A7A7",
}

export default function QuickAddSheet({
  countryCode,
  onOpenChange,
  open,
  product,
}: QuickAddSheetProps) {
  const reducedMotion = useReducedMotion()
  const [isMobile, setIsMobile] = useState(false)
  const [cart, setCart] = useState<HttpTypes.StoreCart | null>(null)
  const [adding, setAdding] = useState(false)
  const [show3d, setShow3d] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const garment3d = useMemo(() => resolveProductGarment3d(product), [product])

  const {
    orderedOptions: options,
    selections,
    selectOption,
    resetSelection,
    selectedVariant,
    availableOptionValues,
    activeColor: selectedColor,
    activeSizeTier: activeFitSizeTier,
    variantSummary: selectedSummary,
    missingOptionPrompt,
  } = useProductVariantSelection({ product })

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 767px)")
    const updateViewport = () => setIsMobile(mediaQuery.matches)
    updateViewport()
    mediaQuery.addEventListener("change", updateViewport)
    return () => mediaQuery.removeEventListener("change", updateViewport)
  }, [])

  const handleSheetOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      resetSelection()
      setShow3d(false)
      setError(null)
    }
    onOpenChange(nextOpen)
  }

  const previewUrl = useMemo(
    () => getPreviewImageUrl(product, options, selections),
    [product, options, selections]
  )
  const { cheapestPrice } = getProductPrice({ product })
  const displayPrice =
    selectedVariant?.calculated_price &&
    typeof selectedVariant.calculated_price.calculated_amount === "number" &&
    typeof selectedVariant.calculated_price.currency_code === "string"
      ? convertToLocale({
          amount: selectedVariant.calculated_price.calculated_amount,
          currency_code: selectedVariant.calculated_price.currency_code,
        })
      : cheapestPrice?.calculated_price ?? null

  const canAdd =
    Boolean(selectedVariant) &&
    isVariantInStock(selectedVariant) &&
    !adding

  const activeFitColor = selectedColor || "Black"
  const hasHuman360 =
    garment3d.enabled &&
    garment3d.fit_silhouette !== "none" &&
    hasVerified360FitAssets({
      productId: product.id,
      productSlug: product.handle ?? product.id,
      fitSilhouette: garment3d.fit_silhouette,
      fabric: garment3d.fabric,
      category: toFitPreviewCategory(garment3d.coverage),
      selectedColor: activeFitColor,
      selectedSizeTier: activeFitSizeTier,
    })

  const handleOptionChange = (optionId: string, value: string) => {
    selectOption(optionId, value)
    setError(null)
  }

  const addSelected = async () => {
    if (!selectedVariant || !isVariantInStock(selectedVariant)) {
      return
    }
    setError(null)
    setAdding(true)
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
        throw new Error(
          "Your piece was added, but the bag could not be refreshed."
        )
      }
      setCart(updatedCart)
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
      onOpenChange(false)
    } catch (caught) {
      setError(
        formatCustomerError(
          caught,
          "We couldn't add that item to your bag right now. Please try again.",
          "cart"
        )
      )
    } finally {
      setAdding(false)
    }
  }

  return (
    <>
      <Drawer.Root
        onOpenChange={handleSheetOpenChange}
        open={open}
        direction={isMobile ? "bottom" : "right"}
      >
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-ink/40" />
          <Drawer.Content
            className={
              isMobile
                ? "fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-sheet bg-surface px-5 pb-[calc(var(--safe-bottom)+18px)] pt-3 shadow-sheet"
                : "fixed inset-y-0 right-0 z-50 flex h-dvh w-[min(420px,100vw)] flex-col overflow-hidden rounded-l-sheet bg-surface px-6 py-6 shadow-sheet"
            }
          >
            {isMobile ? (
              <div className="mx-auto mb-3 h-1 w-10 shrink-0 rounded-pill bg-line-strong/20" />
            ) : null}

            <div className="mb-4 flex shrink-0 items-start justify-between gap-4">
              <div>
                <Drawer.Title className="text-[20px] font-bold leading-[26px] text-ink">
                  Choose options
                </Drawer.Title>
                <Drawer.Description className="mt-0.5 text-[13px] leading-[18px] text-ink-muted">
                  Select each option in order to preview and add to bag.
                </Drawer.Description>
              </div>
              <Drawer.Close asChild>
                <button
                  aria-label="Close options"
                  autoFocus
                  className="flex size-11 shrink-0 items-center justify-center rounded-pill text-ink hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-ink"
                  type="button"
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </Drawer.Close>
            </div>

            <div
              data-testid="quick-add-scroll-body"
              className="min-h-0 flex-1 space-y-3.5 overflow-y-auto overscroll-contain pb-4"
            >
              <div className="flex items-center gap-3.5 rounded-card border border-line bg-canvas p-3">
                <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-tile bg-surface-muted">
                  {previewUrl ? (
                    <StoreMediaImage
                      metadata={getStoreMediaMetadataForUrl(
                        product.metadata,
                        previewUrl
                      )}
                      originalUrl={previewUrl}
                      use="cartThumbnail"
                      alt={
                        selectedColor
                          ? `${product.title} in ${selectedColor}`
                          : product.title
                      }
                      className="size-full object-cover"
                    />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold leading-[20px] text-ink">
                    {product.title}
                  </p>
                  {displayPrice ? (
                    <p className="mt-0.5 text-[14px] font-bold text-ink">
                      {displayPrice}
                    </p>
                  ) : null}
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    {selectedColor ? (
                      <span className="inline-flex items-center gap-1.5 rounded-pill border border-line bg-surface px-2.5 py-0.5 text-[11px] font-medium text-ink">
                        <span
                          aria-hidden="true"
                          className="size-2.5 rounded-pill border border-ink/20"
                          style={{
                            backgroundColor:
                              COLOR_HEX[selectedColor.toLowerCase()] ?? "#D4C4B5",
                          }}
                        />
                        {selectedColor}
                      </span>
                    ) : null}
                    {selectedSummary && !selectedColor ? (
                      <span className="text-[12px] text-ink-muted">
                        {selectedSummary}
                      </span>
                    ) : null}
                    {selectedVariant && isVariantInStock(selectedVariant) ? (
                      <span className="inline-flex items-center gap-1 rounded-pill bg-success-soft px-2 py-0.5 text-[11px] font-medium text-success">
                        <Check size={11} aria-hidden="true" />
                        In stock
                      </span>
                    ) : null}
                    {hasHuman360 ? (
                      <button
                        type="button"
                        onClick={() => setShow3d((v) => !v)}
                        aria-pressed={show3d}
                        className="inline-flex items-center rounded-pill border border-line bg-surface px-2.5 py-0.5 text-[11px] font-medium text-ink hover:border-line-strong"
                      >
                        {show3d ? "Hide fit preview" : "360° Fit Preview"}
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>

              {show3d && hasHuman360 ? (
                <div>
                  <PhotorealisticFitPreview
                    productId={product.id}
                    productSlug={product.handle ?? product.id}
                    fitSilhouette={garment3d.fit_silhouette}
                    category={toFitPreviewCategory(garment3d.coverage)}
                    selectedColor={activeFitColor}
                    selectedBodySize={activeFitSizeTier}
                    fabric={garment3d.fabric}
                    pieces={[
                      {
                        productId: product.id,
                        productSlug: product.handle ?? product.id,
                        label: product.title ?? "Piece",
                        category: toFitPreviewCategory(garment3d.coverage),
                        fitSilhouette: garment3d.fit_silhouette,
                        fabric: garment3d.fabric,
                        colorName: activeFitColor,
                        colorHex: resolveColorHex(
                          activeFitColor,
                          garment3d.color_overrides,
                        ),
                      },
                    ]}
                    fallbackImages={extractProductCarouselImages(
                      product,
                      activeFitColor,
                    )}
                    compact
                    modalCompact
                    hideIfNo360
                    data-testid="quick-add-mannequin-3d"
                  />
                </div>
              ) : null}

              {product.metadata?.hygiene_sealed === true ? (
                <p className="rounded-tile bg-surface-muted px-3 py-2 text-[12px] leading-[17px] text-ink-muted">
                  This item is hygiene sealed. The seal must remain intact for
                  eligible returns.
                </p>
              ) : null}

              {options.map((option, index) => {
                const unlocked = options
                  .slice(0, index)
                  .every((previous) => Boolean(selections[previous.id]))

                if (!unlocked) {
                  return (
                    <div
                      key={option.id}
                      className="rounded-tile border border-dashed border-line px-3.5 py-3 text-[13px] text-ink-muted"
                    >
                      Step {index + 1}: {option.title} — choose{" "}
                      {options[index - 1]?.title.toLowerCase()} first
                    </div>
                  )
                }

                const availableValues = availableOptionValues.get(option.id)

                return (
                  <motion.div
                    key={option.id}
                    initial={
                      reducedMotion || index === 0
                        ? false
                        : { opacity: 0, y: 8 }
                    }
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: reducedMotion ? 0 : 0.22,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="rounded-card border border-line bg-surface p-3.5"
                  >
                    <OptionSelect
                      option={option}
                      current={selections[option.id]}
                      updateOption={(_, value) =>
                        handleOptionChange(option.id, value)
                      }
                      title={option.title}
                      name={`quick-add-${product.id}-${option.id}`}
                      availableValues={availableValues}
                      disabled={adding}
                    />
                  </motion.div>
                )
              })}

              {!options.length && (product.variants?.length ?? 0) > 0 ? (
                <p className="text-[13px] text-ink-muted">
                  Ready to add {product.title} to your bag.
                </p>
              ) : null}

              <ErrorMessage error={error} context="cart" />
            </div>

            <div className="shrink-0 border-t border-line pt-4">
              <Button
                type="button"
                className="min-h-12 w-full rounded-pill"
                disabled={!canAdd}
                isLoading={adding}
                onClick={() => void addSelected()}
              >
                {canAdd
                  ? `Add to bag${displayPrice ? ` · ${displayPrice}` : ""}`
                  : missingOptionPrompt ?? "Unavailable"}
              </Button>
            </div>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
      {cart ? (
        <CartSheet
          cart={cart}
          onClose={() => setCart(null)}
          openOnDesktop
        />
      ) : null}
    </>
  )
}
