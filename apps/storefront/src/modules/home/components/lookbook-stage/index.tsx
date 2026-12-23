"use client"

import { addLookToCart } from "@lib/data/cart"
import { syncCartAttribution, trackMarketingEvent } from "@lib/marketing/tracker"
import {
  findSelectedVariant,
  formatVariantSummary,
  getInitialColorSelection,
  isColorOptionTitle,
  orderProductOptions,
  updateProductOptionSelection,
} from "@lib/hooks/variant-selection"
import type { StoreLook } from "@lib/data/looks"
import type { StorefrontSettings } from "@lib/data/storefront-settings"
import { getAvailableOptionValues, isVariantInStock } from "@lib/util/inventory"
import { notifyCartUpdated } from "@lib/util/cart-events"
import { formatCustomerError } from "@lib/util/checkout-error"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import ErrorMessage from "@modules/checkout/components/error-message"
import { Button, Heading } from "@modules/common/components/ui"
import StoreMediaImage from "@modules/common/components/store-media-image"
import dynamic from "next/dynamic"
import CartSheet from "@modules/cart/components/cart-sheet"
import OptionSelect from "@modules/products/components/product-actions/option-select"

const PhotorealisticFitPreview = dynamic(
  () => import("@modules/products/components/photorealistic-fit-preview"),
  {
    ssr: false,
    loading: () => (
      <div className="aspect-[4/5] w-full animate-pulse rounded-tile border border-white/10 bg-[#19120F] lg:max-h-[304px] lg:max-w-[244px]" />
    ),
  }
)
import {
  extractProductCarouselImages,
  inferBodySizeFromSelections,
  resolveColorHex,
  resolveProductGarment3d,
  toFitPreviewCategory,
  type FitPreviewSizeTier,
  type FitPreviewCategory,
  type MannequinSkinTone,
} from "@lib/3d/garment-config"
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ShoppingBag,
} from "lucide-react"
import useEmblaCarousel from "embla-carousel-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { useParams } from "next/navigation"
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"

type LookbookVariant = Pick<
  HttpTypes.StoreProductVariant,
  | "id"
  | "options"
  | "inventory_quantity"
  | "manage_inventory"
  | "allow_backorder"
  | "calculated_price"
>

export type LookbookProduct = {
  id: string
  handle?: string | null
  title: string
  thumbnail: string | null
  metadata: unknown
  categories: { id: string; name: string }[]
  options: HttpTypes.StoreProductOption[]
  variants: LookbookVariant[]
}

export type LookbookLook = Omit<StoreLook, "items"> & {
  items: (Omit<StoreLook["items"][number], "product"> & {
    product: LookbookProduct
  })[]
}

type SelectionMap = Record<string, Record<string, string>>

type OptionPickerProps = {
  itemId: string
  product: LookbookProduct
  selections: Record<string, string>
  mode: "size" | "all"
  onChange: (optionId: string, value: string) => void
}

const isSizeOption = (title: string) => /^(size|band|cup)$/i.test(title)

const getLookNumberLabel = (lookNumber: string) =>
  lookNumber.replace(/^look\s*/i, "")

function getSelectedVariant(
  product: LookbookProduct,
  selections: Record<string, string>
) {
  return findSelectedVariant(
    product,
    orderProductOptions(product.options),
    selections,
  )
}

function getVariantPrice(
  product: LookbookProduct,
  variant?: LookbookVariant
) {
  type CalculatedPrice = NonNullable<LookbookVariant["calculated_price"]>
  const isDisplayPrice = (
    price: CalculatedPrice | null | undefined
  ): price is CalculatedPrice & {
    calculated_amount: number
    currency_code: string
  } =>
    !!price &&
    typeof price.calculated_amount === "number" &&
    typeof price.currency_code === "string"

  const availablePrices = product.variants
    .map((candidate) => candidate.calculated_price)
    .filter(isDisplayPrice)
  const selectedPrice = isDisplayPrice(variant?.calculated_price)
    ? variant.calculated_price
    : undefined
  const price =
    selectedPrice ??
    availablePrices.sort(
      (left, right) => left.calculated_amount - right.calculated_amount
    )[0]

  if (!price) {
    return null
  }

  return convertToLocale({
    amount: price.calculated_amount,
    currency_code: price.currency_code,
  })
}

function VariantPicker({
  itemId,
  product,
  selections,
  mode,
  onChange,
}: OptionPickerProps) {
  const options = orderProductOptions(product.options).filter(
    (option) => mode === "all" || isSizeOption(option.title)
  )
  const hasBand = options.some((option) => /^band$/i.test(option.title))

  return (
    <div className="flex flex-col gap-3">
      {options.map((option, index) => {
        const unlocked = options
          .slice(0, index)
          .every((previous) => Boolean(selections[previous.id]))
        if (
          hasBand &&
          /^cup$/i.test(option.title) &&
          !options.some(
            (candidate) =>
              /^band$/i.test(candidate.title) && selections[candidate.id]
          )
        ) {
          return null
        }

        return (
          <OptionSelect
            key={`${itemId}-${option.id}`}
            option={option}
            current={selections[option.id]}
            updateOption={onChange}
            title={option.title}
            name={`${itemId}-${option.id}`}
            availableValues={getAvailableOptionValues(
              product.variants,
              selections,
              option.id
            )}
            disabled={!unlocked}
          />
        )
      })}
    </div>
  )
}

function updateOptionSelection(
  product: LookbookProduct,
  current: Record<string, string>,
  optionId: string,
  value: string
) {
  return updateProductOptionSelection(
    product,
    orderProductOptions(product.options),
    current,
    optionId,
    value,
  )
}

function pieceSelectionMessage(
  item: LookbookLook["items"][number],
  selections: Record<string, string>
) {
  if (!item.product.variants.length) {
    return "This piece has no available variants."
  }

  const color = item.product.options.find((option) =>
    /^(color|colour)$/i.test(option.title)
  )
  if (color && !selections[color.id]) {
    return "Select a colour."
  }

  const variant = getSelectedVariant(item.product, selections)
  if (!variant) {
    if (item.product.variants.every((candidate) => !isVariantInStock(candidate))) {
      return "This piece is currently out of stock."
    }
    const band = item.product.options.find((option) =>
      /^band$/i.test(option.title)
    )
    const cup = item.product.options.find((option) =>
      /^cup$/i.test(option.title)
    )
    if (band && !selections[band.id]) {
      return "Select a band size."
    }
    if (cup && !selections[cup.id]) {
      return "Select a cup size."
    }
    return "Choose a size for this piece."
  }

  if (!isVariantInStock(variant)) {
    return "This size is currently out of stock."
  }

  return null
}

function getColorImageForLook(
  look: LookbookLook,
  activeColor: string | null
): string | null {
  if (
    activeColor &&
    look.metadata &&
    typeof look.metadata === "object" &&
    !Array.isArray(look.metadata)
  ) {
    const colorImages = (look.metadata as Record<string, unknown>).color_images
    if (
      colorImages &&
      typeof colorImages === "object" &&
      !Array.isArray(colorImages)
    ) {
      const candidate = (colorImages as Record<string, unknown>)[activeColor]
      if (typeof candidate === "string" && candidate.length > 0) {
        return candidate
      }
    }
  }
  return look.hero_image_url
}

function LookStageCard({
  look,
  selected,
  priority,
  activeColor,
  onSelect,
}: {
  look: LookbookLook
  selected: boolean
  priority: boolean
  activeColor: string | null
  onSelect: () => void
}) {
  const displayImageUrl = selected
    ? getColorImageForLook(look, activeColor)
    : look.hero_image_url

  return (
    <div
      data-testid="look-slide"
      data-look-id={look.id}
      className="relative h-full min-w-0 flex-[0_0_100%]"
    >
      <div
        className="relative h-full w-full overflow-hidden bg-[#120D0B]"
        data-testid="look-stage-card"
      >
        {displayImageUrl ? (
          <>
            <button
              type="button"
              aria-label={`View ${look.title}`}
              aria-current={selected ? "true" : undefined}
              onClick={onSelect}
              className="absolute inset-0 z-0 flex size-full justify-end focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E5C29F]"
            >
              <div className="relative h-full w-full lg:mr-8 lg:w-auto lg:aspect-[3/4] lg:max-w-[54%] xl:mr-14">
                <StoreMediaImage
                  metadata={look.metadata}
                  originalUrl={displayImageUrl}
                  use="pdpGallery"
                  alt={
                    activeColor && selected
                      ? `${look.title} in ${activeColor}`
                      : look.title
                  }
                  className="size-full object-cover object-[50%_18%] transition-opacity duration-300 lg:object-[50%_12%]"
                  priority={priority}
                  loading={priority ? undefined : "lazy"}
                />
                <div className="pointer-events-none absolute inset-y-0 left-0 hidden w-36 bg-gradient-to-r from-[#120D0B] via-[#120D0B]/70 to-transparent lg:block" />
                <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-14 bg-gradient-to-l from-[#120D0B] to-transparent lg:block" />
              </div>
            </button>
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#120D0B] via-[#120D0B]/45 to-[#120D0B]/15 lg:bg-gradient-to-t lg:from-[#120D0B]/75 lg:via-transparent lg:to-[#120D0B]/15" />
          </>
        ) : (
          <div
            data-testid="look-flatlay"
            className="absolute inset-4 flex items-center justify-center gap-2 md:gap-6"
          >
            {look.items.map((item) => (
              <div
                key={item.id}
                className="pointer-events-none relative flex h-full min-w-0 flex-1 flex-col items-center justify-center"
              >
                <button
                  type="button"
                  aria-label={`View ${look.title}`}
                  aria-current={selected ? "true" : undefined}
                  onClick={onSelect}
                  className="absolute inset-0 z-0 block size-full rounded-card focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E5C29F]"
                >
                  <StoreMediaImage
                    metadata={item.product.metadata}
                    originalUrl={item.product.thumbnail}
                    use="pdpGallery"
                    alt={item.product.title}
                    className="pointer-events-none size-full object-contain"
                    priority={priority && item.position === 1}
                    loading={
                      priority && item.position === 1 ? undefined : "lazy"
                    }
                  />
                </button>
                <span className="pointer-events-none absolute inset-x-0 bottom-0 truncate bg-[#120D0B]/85 px-2 py-2 text-center text-[13px] font-semibold leading-[18px] text-[#F7EFE6]">
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function ProgressiveLookPieces({
  look,
  activePieceId,
  activeColor,
  selections,
  foldedByItemId,
  reducedMotion,
  show3dTryOn = true,
  skinTone = "warm-brown",
  previewFocusMode,
  onPreviewFocusChange,
  hasFocusedPiece,
  manualBodySize,
  onManualBodySizeChange,
  busy,
  error,
  bundlePrice,
  canAdd,
  disabledReason,
  onSelectPiece,
  onToggleFold,
  onOptionChange,
  onAdd,
}: {
  look: LookbookLook
  activePieceId: string
  activeColor: string | null
  selections: SelectionMap
  foldedByItemId: Record<string, boolean>
  reducedMotion: boolean
  show3dTryOn?: boolean
  skinTone?: MannequinSkinTone
  previewFocusMode: "auto" | FitPreviewCategory
  onPreviewFocusChange: (next: FitPreviewCategory) => void
  hasFocusedPiece: boolean
  manualBodySize?: FitPreviewSizeTier
  onManualBodySizeChange: (size: FitPreviewSizeTier) => void
  busy: boolean
  error: string | null
  bundlePrice: string | null
  canAdd: boolean
  disabledReason: string
  onSelectPiece: (itemId: string) => void
  onToggleFold: (itemId: string) => void
  onOptionChange: (itemId: string, optionId: string, value: string) => void
  onAdd: () => void
}) {
  const messages = look.items.map((item) =>
    pieceSelectionMessage(item, selections[item.id] ?? {})
  )
  const compareAt =
    look.compare_at_price_kes &&
    look.compare_at_price_kes > look.bundle_price_kes
      ? convertToLocale({
          amount: look.compare_at_price_kes,
          currency_code: "kes",
        })
      : null
  const look3dPieces = useMemo(
    () =>
      look.items.map((item) => {
        const garment3d = resolveProductGarment3d(item.product)
        const colorOpt = item.product.options.find((opt) =>
          /^(color|colour|shade)$/i.test(opt.title)
        )
        const selectedColor = colorOpt
          ? selections[item.id]?.[colorOpt.id] ??
            colorOpt.values?.[0]?.value ??
            activeColor ??
            "Warm Nude"
          : activeColor ?? "Warm Nude"
        return {
          productId: item.product_id,
          productSlug: item.product.handle ?? item.product_id,
          label: item.label,
          category: toFitPreviewCategory(garment3d.coverage),
          fitSilhouette: garment3d.fit_silhouette,
          fabric: garment3d.fabric,
          colorName: selectedColor,
          colorHex: resolveColorHex(selectedColor, garment3d.color_overrides),
        }
      }),
    [activeColor, look.items, selections]
  )

  const allPiecesFolded =
    look.items.length > 0 && look.items.every((item) => Boolean(foldedByItemId[item.id]))
  const focusedItem =
    look.items.find((item) => item.id === activePieceId) ?? look.items[0] ?? null
  const focusedItemCategory = focusedItem
    ? toFitPreviewCategory(resolveProductGarment3d(focusedItem.product).coverage)
    : "full_set"

  const resolvedPreviewCategory: FitPreviewCategory =
    look.items.length < 2
      ? focusedItemCategory
      : previewFocusMode !== "auto"
        ? previewFocusMode
        : !hasFocusedPiece || allPiecesFolded
          ? "full_set"
          : focusedItemCategory

  const lookFitSilhouette = useMemo(() => {
    if (resolvedPreviewCategory !== "full_set" && focusedItem) {
      return resolveProductGarment3d(focusedItem.product).fit_silhouette
    }
    if (
      look3dPieces.length >= 2 &&
      (look3dPieces.every(
        (piece) =>
          piece.fitSilhouette === "seamless_bra" ||
          piece.fitSilhouette === "seamless_brief"
      ) ||
        look3dPieces.every(
          (piece) =>
            piece.fitSilhouette === "lace_bra" ||
            piece.fitSilhouette === "bralette" ||
            piece.fitSilhouette === "lace_bikini"
        ))
    ) {
      return "lingerie_set"
    }
    return look3dPieces[0]?.fitSilhouette ?? "seamless_brief"
  }, [focusedItem, look3dPieces, resolvedPreviewCategory])

  const hasWearableLookPiece = look3dPieces.some(
    (piece) => piece.fitSilhouette !== "none"
  )

  const resolvedBodySize = useMemo<FitPreviewSizeTier>(() => {
    const collectSizeValues = (item: LookbookLook["items"][number] | null) => {
      if (!item) return []
      return item.product.options
        .filter((opt) => !/^(color|colour|shade)$/i.test(opt.title ?? ""))
        .map((opt) => selections[item.id]?.[opt.id])
        .filter((val): val is string => Boolean(val))
    }

    const activeSizes = collectSizeValues(focusedItem)
    if (activeSizes.length > 0) {
      return inferBodySizeFromSelections(activeSizes, "m")
    }
    const anySizes = look.items.flatMap((item) => collectSizeValues(item))
    if (anySizes.length > 0) {
      return inferBodySizeFromSelections(anySizes, "m")
    }
    return manualBodySize ?? "m"
  }, [focusedItem, look.items, manualBodySize, selections])

  const stickySentinelRef = useRef<HTMLDivElement | null>(null)
  const [isMobilePinned, setIsMobilePinned] = useState(false)

  useEffect(() => {
    const sentinel = stickySentinelRef.current
    if (!sentinel || typeof window === "undefined") return

    const mql = window.matchMedia("(max-width: 1023px)")
    let observer: IntersectionObserver | null = null

    const setup = () => {
      observer?.disconnect()
      if (!mql.matches) {
        setIsMobilePinned(false)
        return
      }
      observer = new IntersectionObserver(
        ([entry]) => {
          setIsMobilePinned(
            Boolean(entry) && !entry.isIntersecting && entry.boundingClientRect.top < 88
          )
        },
        { rootMargin: "-87px 0px 0px 0px", threshold: [0] }
      )
      observer.observe(sentinel)
    }

    setup()
    mql.addEventListener?.("change", setup)
    return () => {
      observer?.disconnect()
      mql.removeEventListener?.("change", setup)
    }
  }, [look.id])

  const focusedPieceColor = look3dPieces.find(
    (p) => p.productId === focusedItem?.product_id
  )?.colorName
  const effectiveLookColor =
    activeColor ?? focusedPieceColor ?? look3dPieces[0]?.colorName ?? null
  const previewImageUrl = getColorImageForLook(look, effectiveLookColor)

  const lookFallbackImages = useMemo(() => {
    const urls: { url: string; alt?: string }[] = []
    const seen = new Set<string>()
    const add = (url: string | null | undefined, alt: string) => {
      if (!url || seen.has(url)) return
      seen.add(url)
      urls.push({ url, alt })
    }
    const colorMatchedLookImg = getColorImageForLook(look, effectiveLookColor)
    if (colorMatchedLookImg) {
      add(
        colorMatchedLookImg,
        effectiveLookColor
          ? `${look.title} in ${effectiveLookColor}`
          : look.title
      )
      // When an authentic on-model look photo exists for the active color (e.g. Burgundy vs Black lace),
      // show ONLY that color-matched on-model editorial photo—never mix in unrelated black flat-lays.
      return urls
    }
    add(look.hero_image_url, look.title)
    for (const piece of look3dPieces) {
      const item = look.items.find((i) => i.product_id === piece.productId)
      if (!item) continue
      for (const img of extractProductCarouselImages(item.product, piece.colorName)) {
        add(img.url, img.alt)
      }
    }
    return urls
  }, [effectiveLookColor, look, look3dPieces])

  return (
    <div
      id="look-pieces-panel"
      data-testid="look-pieces-panel"
      className="border-t border-white/10 bg-[#120D0B] px-4 pb-24 pt-6 md:px-10 md:pb-16 md:pt-10"
    >
      <div className="mx-auto max-w-[1280px]">
        <div className="block space-y-4 lg:grid lg:grid-cols-12 lg:items-start lg:gap-x-8 lg:gap-y-3 lg:space-y-0">
          {/* Rendered first on mobile so summary/price never gets sliced behind sticky bar; placed below preview on desktop */}
          <div className="rounded-card border border-white/15 bg-[#1B130F]/95 p-3.5 shadow-sheet backdrop-blur-xl lg:col-span-5 lg:col-start-1 lg:row-start-2 lg:p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D9B89A]">
                In this look · {look.items.length} pieces
              </p>
              {activeColor ? (
                <span className="rounded-pill border border-[#E5C29F]/40 bg-[#E5C29F]/15 px-2.5 py-0.5 text-[10px] font-medium text-[#E5C29F]">
                  {activeColor}
                </span>
              ) : null}
            </div>
            <h2 className="mt-0.5 truncate font-serif text-[20px] font-normal leading-[26px] text-[#F7EFE6] lg:text-[26px] lg:leading-[32px]">
              {look.title}
            </h2>
            <p className="mt-0.5 text-[12px] leading-[17px] text-[#B6A79A] lg:text-[13px]">
              Pick a colour &amp; size per piece to preview the live fit on the model.
            </p>
            <div className="mt-2 flex items-baseline gap-2.5">
              {compareAt ? (
                <span className="text-[12px] text-[#8E7F73] line-through">
                  {compareAt}
                </span>
              ) : null}
              <span className="text-[16px] font-bold text-[#E5C29F] lg:text-[18px]">
                {bundlePrice}
              </span>
            </div>
          </div>

          <div ref={stickySentinelRef} className="h-px w-full lg:hidden" aria-hidden="true" />

          <div
            data-testid="lookbook-sticky-preview-shell"
            data-pinned={isMobilePinned ? "true" : "false"}
            className="sticky top-[86px] z-30 -mx-4 border-b border-white/15 bg-[#120D0B] px-4 pb-2.5 pt-2 shadow-[0_12px_28px_rgba(0,0,0,0.7)] lg:col-span-5 lg:col-start-1 lg:row-start-1 lg:top-24 lg:mx-0 lg:border-b-0 lg:bg-transparent lg:p-0 lg:shadow-none"
          >
            {show3dTryOn && hasWearableLookPiece && look3dPieces.length ? (
              <PhotorealisticFitPreview
                lookId={look.id}
                productId={
                  resolvedPreviewCategory === "full_set"
                    ? (look.items[0]?.product_id ?? look.id)
                    : (focusedItem?.product_id ?? look.items[0]?.product_id ?? look.id)
                }
                productSlug={
                  resolvedPreviewCategory === "full_set"
                    ? (look.items[0]?.product.handle ?? look.id)
                    : (focusedItem?.product.handle ?? look.items[0]?.product.handle ?? look.id)
                }
                fitSilhouette={lookFitSilhouette}
                category={resolvedPreviewCategory}
                onCategoryChange={onPreviewFocusChange}
                selectedColor={
                  (resolvedPreviewCategory === "full_set"
                    ? effectiveLookColor
                    : focusedPieceColor) ??
                  look3dPieces[0]?.colorName ??
                  "Black"
                }
                selectedSkinTone={skinTone}
                selectedBodySize={resolvedBodySize}
                onBodySizeChange={onManualBodySizeChange}
                fabric={
                  resolvedPreviewCategory !== "full_set" && focusedItem
                    ? resolveProductGarment3d(focusedItem.product).fabric
                    : look3dPieces[0]?.fabric
                }
                pieces={look3dPieces}
                fallbackImages={lookFallbackImages}
                showFocusSwitcher={look.items.length >= 2}
                theme="dark"
                compact
                pinnedCompact={isMobilePinned}
                data-testid="lookbook-mannequin-3d"
              />
            ) : previewImageUrl ? (
              <div className="relative h-60 w-full overflow-hidden rounded-card bg-[#1B130F] lg:h-[380px]">
                <StoreMediaImage
                  metadata={look.metadata}
                  originalUrl={previewImageUrl}
                  use="pdpGallery"
                  alt={
                    activeColor
                      ? `${look.title} in ${activeColor}`
                      : look.title
                  }
                  className="size-full object-cover object-top transition-opacity duration-300"
                />
              </div>
            ) : null}
          </div>

          <div className="space-y-4 lg:col-span-7 lg:col-start-6 lg:row-span-2 lg:row-start-1">
            <div className="flex flex-wrap items-center justify-between gap-2 lg:hidden">
              <p className="text-[12px] text-[#B6A79A]">
                Tap a colour to preview above, then pick your size.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {look.items.map((item, index) => {
                const selectedOptions = selections[item.id] ?? {}
                const selectedVariant = getSelectedVariant(
                  item.product,
                  selectedOptions
                )
                const message = messages[index]
                const isComplete = message === null
                const isFolded = Boolean(foldedByItemId[item.id])
                const isActivePiece = item.id === activePieceId
                const colorOption = item.product.options.find((option) =>
                  isColorOptionTitle(option.title)
                )
                const pieceColor = colorOption
                  ? selectedOptions[colorOption.id] ?? null
                  : null
                const pieceSummary = formatVariantSummary(
                  orderProductOptions(item.product.options),
                  selectedOptions,
                )
                const hasOwnThumb = Boolean(item.product.thumbnail)
                const piecePreviewUrl =
                  item.product.thumbnail ?? getColorImageForLook(look, pieceColor)

                return (
                  <section
                    key={item.id}
                    id={`look-piece-${item.id}`}
                    data-look-item-id={item.id}
                    data-selected-piece={isActivePiece}
                    aria-labelledby={`look-piece-title-${item.id}`}
                    onClick={() => onSelectPiece(item.id)}
                    className={`scroll-mt-[290px] scroll-mb-28 rounded-card border bg-[#F7F3EE] p-4 text-[#111111] shadow-card transition-all lg:scroll-mt-28 lg:scroll-mb-8 md:p-5 ${
                      isActivePiece
                        ? "border-[#E5C29F] ring-2 ring-[#E5C29F]/60"
                        : "border-white/15"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        {piecePreviewUrl ? (
                          <div className="relative h-12 w-10 shrink-0 overflow-hidden rounded-tile border border-[#E6E3DE] bg-[#ECE3DA]">
                            <StoreMediaImage
                              metadata={
                                hasOwnThumb
                                  ? item.product.metadata
                                  : look.metadata
                              }
                              originalUrl={piecePreviewUrl}
                              use="cartThumbnail"
                              alt={
                                pieceColor
                                  ? `${item.label} in ${pieceColor}`
                                  : item.label
                              }
                              className={
                                hasOwnThumb
                                  ? "size-full object-cover object-center"
                                  : "size-full object-cover object-top"
                              }
                            />
                          </div>
                        ) : null}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="flex size-5 shrink-0 items-center justify-center rounded-pill bg-[#120D0B] font-mono text-[10px] text-[#F7EFE6]">
                              {item.position}
                            </span>
                            <h3
                              id={`look-piece-title-${item.id}`}
                              className="text-[15px] font-semibold leading-[20px] text-[#111111]"
                            >
                              {item.label}
                            </h3>
                            <span className="text-[13px] whitespace-nowrap text-[#6B6B6B]">
                              ·{" "}
                              {getVariantPrice(item.product, selectedVariant) ??
                                getVariantPrice(item.product)}
                            </span>
                          </div>
                          {pieceSummary ? (
                            <p className="mt-0.5 truncate text-[12px] font-medium text-[#6B6B6B]">
                              {pieceSummary}
                            </p>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {selectedVariant && isVariantInStock(selectedVariant) ? (
                          <span className="inline-flex items-center gap-1 rounded-pill bg-[#E4F5EA] px-2.5 py-0.5 text-[11px] font-medium text-[#1F9D55]">
                            <Check size={11} aria-hidden="true" />
                            Ready
                          </span>
                        ) : null}
                        {isComplete ? (
                          <button
                            type="button"
                            aria-expanded={!isFolded}
                            aria-label={
                              isFolded
                                ? `Edit ${item.label}`
                                : `Collapse ${item.label}`
                            }
                            onClick={(event) => {
                              event.stopPropagation()
                              onToggleFold(item.id)
                            }}
                            className="inline-flex min-h-8 items-center gap-1 rounded-pill border border-[#D8D1C7] bg-white px-2.5 text-[12px] font-medium text-[#111111] transition-colors hover:border-[#111111]"
                          >
                            <span>{isFolded ? "Edit" : "Done"}</span>
                            {isFolded ? (
                              <ChevronDown size={13} aria-hidden="true" />
                            ) : (
                              <ChevronUp size={13} aria-hidden="true" />
                            )}
                          </button>
                        ) : null}
                      </div>
                    </div>

                    <AnimatePresence initial={false}>
                      {!isFolded ? (
                        <motion.div
                          key={`body-${item.id}`}
                          initial={
                            reducedMotion
                              ? false
                              : { height: 0, opacity: 0 }
                          }
                          animate={{ height: "auto", opacity: 1 }}
                          exit={
                            reducedMotion
                              ? { opacity: 0 }
                              : { height: 0, opacity: 0 }
                          }
                          transition={{
                            duration: reducedMotion ? 0 : 0.28,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className="overflow-hidden"
                        >
                          <div className="mt-3 border-t border-[#E6E3DE] pt-3">
                            <VariantPicker
                              itemId={item.id}
                              product={item.product}
                              selections={selectedOptions}
                              mode="all"
                              onChange={(optionId, value) =>
                                onOptionChange(item.id, optionId, value)
                              }
                            />

                            {message ? (
                              <p className="mt-2.5 text-[12px] leading-[16px] text-[#6B6B6B]">
                                {message}
                              </p>
                            ) : null}
                          </div>
                        </motion.div>
                      ) : null}
                    </AnimatePresence>
                  </section>
                )
              })}
            </div>

            <div className="scroll-mt-[290px] scroll-mb-28 flex flex-col items-stretch justify-between gap-3 rounded-card border border-white/15 bg-[#1D1511] p-4 sm:flex-row sm:items-center md:px-5 lg:scroll-mt-28 lg:scroll-mb-8">
              <div>
                <p className="text-[14px] font-semibold text-[#F7EFE6]">
                  Complete {look.title}
                </p>
                <p className="text-[12px] text-[#CFC3B8]">
                  {!canAdd
                    ? disabledReason
                    : `${look.items.length} pieces ready to add at bundle price`}
                </p>
              </div>
              <Button
                type="button"
                className="min-h-11 rounded-pill border-0 bg-[#E5C29F] px-7 text-[14px] font-medium text-[#1A120E] hover:bg-[#F0D3B5] disabled:bg-white/15 disabled:text-[#CFC3B8]"
                disabled={!canAdd || busy}
                isLoading={busy}
                onClick={onAdd}
              >
                Add full look to bag · {bundlePrice}
              </Button>
            </div>
            <ErrorMessage error={error} context="cart" />
          </div>
        </div>
      </div>
    </div>
  )
}

const emptySubscribe = () => () => {}

export default function LookbookStage({
  looks,
  settings,
}: {
  looks: LookbookLook[]
  settings: StorefrontSettings
}) {
  const countryCode = useParams().countryCode as string
  const reducedMotionPreference = useReducedMotion()
  const hasMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )
  const reducedMotion = hasMounted ? Boolean(reducedMotionPreference) : false
  const carouselOptions = useMemo(
    () => ({ align: "center" as const, loop: looks.length > 1 }),
    [looks.length]
  )
  const [carouselRef, carouselApi] = useEmblaCarousel(carouselOptions)
  const [activeLookId, setActiveLookId] = useState(looks[0]?.id ?? "")
  const [activePieceId, setActivePieceId] = useState(
    looks[0]?.items[0]?.id ?? ""
  )
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)
  const [selections, setSelections] = useState<SelectionMap>(() =>
    Object.fromEntries(
      looks.flatMap((look) =>
        look.items.map((item) => [
          item.id,
          getInitialColorSelection(item.product),
        ])
      )
    )
  )
  const [isPaused, setIsPaused] = useState(
    !(settings.lookbook_autoplay?.enabled ?? true)
  )
  const [activeColorByLook, setActiveColorByLook] = useState<
    Record<string, string | null>
  >({})
  const [foldedByItemId, setFoldedByItemId] = useState<Record<string, boolean>>(
    {}
  )
  const [hasFocusedPiece, setHasFocusedPiece] = useState(false)
  const [previewFocusMode, setPreviewFocusMode] = useState<
    "auto" | FitPreviewCategory
  >("auto")
  const [manualBodySizeByLook, setManualBodySizeByLook] = useState<
    Record<string, FitPreviewSizeTier>
  >({})
  const [isAdding, setIsAdding] = useState(false)
  const [addError, setAddError] = useState<string | null>(null)
  const [addedCart, setAddedCart] = useState<HttpTypes.StoreCart | null>(null)

  useEffect(() => {
    if (!carouselApi) {
      return
    }

    const updateStageDistance = () => {
      const progress = carouselApi.scrollProgress()
      const snaps = carouselApi.scrollSnapList()
      const nodes = carouselApi.slideNodes()
      const span = Math.max(snaps.length - 1, 1)

      snaps.forEach((snap, index) => {
        const node = nodes[index]
        if (!node) {
          return
        }

        const distance = Math.min(Math.abs(snap - progress) * span, 1)
        node.style.setProperty("--stage-d", distance.toFixed(3))
      })
    }

    updateStageDistance()
    carouselApi.on("scroll", updateStageDistance)
    carouselApi.on("reInit", updateStageDistance)
    carouselApi.on("resize", updateStageDistance)

    return () => {
      carouselApi.off("scroll", updateStageDistance)
      carouselApi.off("reInit", updateStageDistance)
      carouselApi.off("resize", updateStageDistance)
    }
  }, [carouselApi])

  const filteredLooks = useMemo(() => {
    if (!selectedCategory) {
      return looks
    }

    const matches = looks.filter((look) =>
      look.items.some((item) =>
        item.product.categories.some(
          (category) => category.id === selectedCategory
        )
      )
    )

    return matches.length ? matches : looks
  }, [looks, selectedCategory])
  const categories = useMemo(() => {
    const categoryMap = new Map<string, string>()
    for (const look of looks) {
      for (const item of look.items) {
        for (const category of item.product.categories) {
          categoryMap.set(category.id, category.name)
        }
      }
    }
    return Array.from(categoryMap, ([id, name]) => ({ id, name }))
  }, [looks])
  const activeLook =
    filteredLooks.find((look) => look.id === activeLookId) ??
    filteredLooks[0] ??
    null
  const selectionMessages = activeLook
    ? activeLook.items.map((item) =>
        pieceSelectionMessage(item, selections[item.id] ?? {})
      )
    : []
  const canAddFullLook =
    !!activeLook && selectionMessages.every((message) => message === null)
  const addFullLookReason =
    selectionMessages.find(Boolean) ??
    "Choose an available colour and size for every piece."
  const bundlePrice = activeLook
    ? convertToLocale({
        amount: activeLook.bundle_price_kes,
        currency_code: "kes",
      })
    : null
  const activeIndex = filteredLooks.findIndex(
    (look) => look.id === activeLook?.id
  )

  const selectLook = useCallback(
    (look: LookbookLook) => {
      setIsPaused(true)
      const index = filteredLooks.findIndex(({ id }) => id === look.id)
      if (index >= 0) {
        carouselApi?.scrollTo(index)
      }
      setActiveLookId(look.id)
      setActivePieceId(look.items[0]?.id ?? "")
      setHasFocusedPiece(false)
      setPreviewFocusMode("auto")
      setAddError(null)
    },
    [carouselApi, filteredLooks]
  )

  const handleCarouselSelect = useCallback(() => {
    if (!carouselApi) {
      return
    }
    const look = filteredLooks[carouselApi.selectedScrollSnap()]
    if (look) {
      setActiveLookId(look.id)
      setActivePieceId(look.items[0]?.id ?? "")
      setHasFocusedPiece(false)
      setPreviewFocusMode("auto")
      setAddError(null)
    }
  }, [carouselApi, filteredLooks])

  useEffect(() => {
    if (!carouselApi || !filteredLooks.length) {
      return
    }
    const index = filteredLooks.findIndex(({ id }) => id === activeLookId)
    if (index >= 0 && carouselApi.selectedScrollSnap() !== index) {
      carouselApi.scrollTo(index)
    }
  }, [activeLookId, carouselApi, filteredLooks])

  useEffect(() => {
    if (!carouselApi) {
      return
    }
    carouselApi.on("select", handleCarouselSelect)
    return () => {
      carouselApi.off("select", handleCarouselSelect)
    }
  }, [carouselApi, handleCarouselSelect])

  useEffect(() => {
    if (
      !carouselApi ||
      isPaused ||
      reducedMotion ||
      !settings.lookbook_autoplay.enabled ||
      filteredLooks.length < 2
    ) {
      return
    }

    const intervalId = window.setInterval(
      () => carouselApi.scrollNext(),
      settings.lookbook_autoplay.interval_ms
    )
    return () => window.clearInterval(intervalId)
  }, [
    carouselApi,
    filteredLooks.length,
    isPaused,
    reducedMotion,
    settings.lookbook_autoplay.enabled,
    settings.lookbook_autoplay.interval_ms,
  ])

  const changeOption = (
    itemId: string,
    product: LookbookProduct,
    optionId: string,
    value: string
  ) => {
    setIsPaused(true)
    setActivePieceId(itemId)
    setHasFocusedPiece(true)
    setPreviewFocusMode("auto")
    const option = product.options.find((candidate) => candidate.id === optionId)
    if (option && isColorOptionTitle(option.title) && activeLook) {
      setActiveColorByLook((previous) => ({
        ...previous,
        [activeLook.id]: value,
      }))
    }
    const nextItemSelection = updateOptionSelection(
      product,
      selections[itemId] ?? {},
      optionId,
      value
    )
    const nextSelections = {
      ...selections,
      [itemId]: nextItemSelection,
    }
    setSelections(nextSelections)
    setAddError(null)

    if (activeLook) {
      const currentItem = activeLook.items.find((item) => item.id === itemId)
      const isNowComplete =
        currentItem &&
        pieceSelectionMessage(currentItem, nextItemSelection) === null

      if (isNowComplete) {
        const nextIncomplete = activeLook.items.find(
          (candidate) =>
            candidate.id !== itemId &&
            pieceSelectionMessage(
              candidate,
              nextSelections[candidate.id] ?? {}
            ) !== null
        )
        setFoldedByItemId((previous) => ({
          ...previous,
          [itemId]: true,
          ...(nextIncomplete ? { [nextIncomplete.id]: false } : {}),
        }))
        if (nextIncomplete) {
          setActivePieceId(nextIncomplete.id)
          requestAnimationFrame(() => {
            document
              .getElementById(`look-piece-${nextIncomplete.id}`)
              ?.scrollIntoView({
                behavior: reducedMotion ? "auto" : "smooth",
                block: "nearest",
              })
          })
        }
      } else {
        setFoldedByItemId((previous) => ({
          ...previous,
          [itemId]: false,
        }))
      }
    }
  }

  const scrollToPiece = (itemId?: string) => {
    setIsPaused(true)
    if (itemId) {
      setActivePieceId(itemId)
      setFoldedByItemId((previous) => ({
        ...previous,
        [itemId]: false,
      }))
    }
    setAddError(null)
    requestAnimationFrame(() => {
      const target =
        (itemId && document.getElementById(`look-piece-${itemId}`)) ||
        document.getElementById("look-pieces-panel")
      target?.scrollIntoView({
        behavior: reducedMotion ? "auto" : "smooth",
        block: "nearest",
      })
    })
  }

  const addFullLook = async () => {
    if (!activeLook || !canAddFullLook) {
      return
    }
    const pieces = activeLook.items.map((item) => {
      const variant = getSelectedVariant(
        item.product,
        selections[item.id] ?? {}
      )
      return {
        look_item_id: item.id,
        variant_id: variant?.id,
        in_stock: isVariantInStock(variant),
      }
    })
    if (pieces.some((piece) => !piece.variant_id || !piece.in_stock)) {
      return
    }

    setIsAdding(true)
    setAddError(null)
    try {
      const cart = await addLookToCart({
        countryCode,
        lookId: activeLook.id,
        pieces: pieces.map((piece) => ({
          look_item_id: piece.look_item_id,
          variant_id: piece.variant_id!,
        })),
      })
      notifyCartUpdated()
      setAddedCart(cart)
      void syncCartAttribution(cart.id)
      trackMarketingEvent({
        name: "AddToCart",
        value_kes: activeLook.bundle_price_kes,
        items: activeLook.items.map((item) => ({
          product_id: item.product_id,
          category: item.product.categories?.[0]?.name ?? null,
          quantity: item.quantity || 1,
        })),
      })
    } catch (error) {
      setAddError(
        formatCustomerError(
          error,
          "We couldn't add this look to your bag right now. Check each piece's availability and try again.",
          "cart"
        )
      )
    } finally {
      setIsAdding(false)
    }
  }

  if (!looks.length) {
    return (
      <section className="bg-[#120D0B] px-4 py-16 text-center text-[#F7EFE6] md:px-10">
        <Heading level="h1" className="font-serif font-normal text-[#F7EFE6]">
          The lookbook
        </Heading>
        <p className="mt-3 text-[15px] leading-[22px] text-[#CFC3B8]">
          There are no published looks yet.
        </p>
      </section>
    )
  }

  return (
    <section
      id="lookbook-stage"
      data-testid="lookbook-stage"
      className="relative bg-[#120D0B] text-[#F7EFE6]"
    >
      <div
        className="relative flex min-h-[80svh] w-full flex-col justify-end overflow-hidden lg:h-[min(calc(100svh-88px),820px)] lg:min-h-[600px]"
        role="region"
        aria-label="Lookbook stage"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget || filteredLooks.length < 2) {
            return
          }
          const currentIdx = Math.max(
            0,
            filteredLooks.findIndex((look) => look.id === activeLook?.id)
          )
          if (event.key === "ArrowLeft") {
            event.preventDefault()
            const prevIndex =
              (currentIdx - 1 + filteredLooks.length) % filteredLooks.length
            selectLook(filteredLooks[prevIndex])
          } else if (event.key === "ArrowRight") {
            event.preventDefault()
            const nextIndex = (currentIdx + 1) % filteredLooks.length
            selectLook(filteredLooks[nextIndex])
          }
        }}
      >
        <div
          className="absolute inset-0 z-10 overflow-hidden"
          ref={carouselRef}
          onTouchStart={() => setIsPaused(true)}
        >
          <div className="flex h-full">
            {filteredLooks.map((look, index) => {
              const isSelected = look.id === activeLook?.id
              const isLcp = isSelected && index === 0 && activeIndex === 0

              return (
                <LookStageCard
                  key={look.id}
                  look={look}
                  selected={isSelected}
                  priority={isLcp}
                  activeColor={activeColorByLook[look.id] ?? null}
                  onSelect={() => selectLook(look)}
                />
              )
            })}
          </div>
        </div>

        <div className="pointer-events-none relative z-20 mx-auto flex w-full max-w-[1280px] flex-col justify-between gap-4 px-4 pb-28 pt-[46svh] md:gap-5 md:px-10 md:pb-8 md:pt-12 lg:justify-end lg:pb-8 lg:pt-8">
          {looks.length >= settings.category_pill_visibility_threshold &&
          categories.length ? (
            <div
              role="group"
              aria-label="Filter looks by category"
              className="pointer-events-auto no-scrollbar flex gap-2 overflow-x-auto pb-1"
            >
              <button
                type="button"
                data-testid="look-category"
                aria-pressed={!selectedCategory}
                onClick={() => {
                  setSelectedCategory(null)
                  if (looks[0]) selectLook(looks[0])
                }}
                className={`min-h-10 shrink-0 rounded-pill border px-5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C29F] ${
                  selectedCategory
                    ? "border-white/15 bg-black/30 text-[#D8CBC0] backdrop-blur-md hover:bg-white/10"
                    : "border-[#E5C29F] bg-[#E5C29F] text-[#1A120E]"
                }`}
              >
                All looks
              </button>
              {categories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  data-testid="look-category"
                  aria-pressed={selectedCategory === category.id}
                  onClick={() => {
                    setSelectedCategory(category.id)
                    const match = looks.find((look) =>
                      look.items.some((item) =>
                        item.product.categories.some(
                          (candidate) => candidate.id === category.id
                        )
                      )
                    )
                    if (match) {
                      setActiveLookId(match.id)
                      setActivePieceId(
                        match.items.find((item) =>
                          item.product.categories.some(
                            (candidate) => candidate.id === category.id
                          )
                        )?.id ?? match.items[0]?.id ?? ""
                      )
                    }
                  }}
                  className={`min-h-10 shrink-0 rounded-pill border px-5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C29F] ${
                    selectedCategory === category.id
                      ? "border-[#E5C29F] bg-[#E5C29F] text-[#1A120E]"
                      : "border-white/15 bg-black/30 text-[#D8CBC0] backdrop-blur-md hover:bg-white/10"
                  }`}
                >
                  {category.name}
                </button>
              ))}
            </div>
          ) : null}

          <div className="pointer-events-none max-w-[34rem] space-y-3">
            <Heading
              level="h1"
              className="font-serif text-[38px] font-normal leading-[42px] tracking-[-0.01em] text-[#F7EFE6] md:text-[64px] md:leading-[68px]"
            >
              {activeLook?.title ?? "A look, piece by piece"}
            </Heading>
            {settings.hero_show_captions && activeLook?.description ? (
              <p className="max-w-[30rem] text-[15px] leading-[22px] text-[#E6DDD4]">
                {activeLook.description}
              </p>
            ) : null}
            <div className="pointer-events-auto flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                data-testid="shop-the-look"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-pill bg-[#E5C29F] px-6 text-[14px] font-medium text-[#1A120E] transition-all hover:bg-[#F0D3B5] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C29F]"
                onClick={() => scrollToPiece(activeLook?.items[0]?.id)}
              >
                <ShoppingBag aria-hidden="true" size={16} />
                Shop This Look
              </button>
            </div>
          </div>

          <div className="pointer-events-auto flex flex-col gap-4 pt-2 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                {filteredLooks.map((look) => {
                  const thumbUrl =
                    look.hero_image_url ?? look.items[0]?.product.thumbnail
                  const active = look.id === activeLook?.id
                  return (
                    <button
                      key={look.id}
                      type="button"
                      data-testid="look-number"
                      aria-label={`Show look ${getLookNumberLabel(look.look_number)}`}
                      aria-current={active ? "true" : undefined}
                      onClick={() => selectLook(look)}
                      className={`group relative size-12 shrink-0 overflow-hidden rounded-tile border-2 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C29F] ${
                        active
                          ? "scale-105 border-[#E5C29F] ring-2 ring-[#E5C29F]/40"
                          : "border-white/25 opacity-75 hover:opacity-100"
                      }`}
                    >
                      {thumbUrl ? (
                        <StoreMediaImage
                          metadata={
                            look.hero_image_url
                              ? look.metadata
                              : look.items[0]?.product.metadata
                          }
                          originalUrl={thumbUrl}
                          use="cartThumbnail"
                          alt={look.title}
                          className="size-full object-cover object-top"
                        />
                      ) : (
                        <span className="flex size-full items-center justify-center bg-black/50 font-mono text-[11px] text-[#F7EFE6]">
                          {getLookNumberLabel(look.look_number)}
                        </span>
                      )}
                      <span className="sr-only">
                        {getLookNumberLabel(look.look_number)}
                      </span>
                    </button>
                  )
                })}
              </div>
              {filteredLooks.length > 1 ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Previous look"
                    onClick={() => {
                      setIsPaused(true)
                      carouselApi?.scrollPrev()
                    }}
                    className="flex size-10 items-center justify-center rounded-pill border border-white/20 bg-black/35 text-[#F7EFE6] backdrop-blur-md transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C29F]"
                  >
                    <ChevronLeft aria-hidden="true" size={18} />
                  </button>
                  <button
                    type="button"
                    aria-label="Next look"
                    onClick={() => {
                      setIsPaused(true)
                      carouselApi?.scrollNext()
                    }}
                    className="flex size-10 items-center justify-center rounded-pill border border-white/20 bg-black/35 text-[#F7EFE6] backdrop-blur-md transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C29F]"
                  >
                    <ChevronRight aria-hidden="true" size={18} />
                  </button>
                </div>
              ) : null}
            </div>

            {activeLook ? (
              <div
                data-testid="lookbook-stage-bar"
                className="hidden flex-col gap-2.5 rounded-card border border-white/15 bg-[#1D1511]/80 p-3 shadow-sheet backdrop-blur-xl md:flex md:flex-row md:items-center md:gap-4"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    data-testid="look-title"
                    className="mr-1 text-[13px] font-semibold text-[#F7EFE6]"
                  >
                    {activeLook.title}
                  </span>
                  {activeLook.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => scrollToPiece(item.id)}
                      className="inline-flex items-center gap-1 rounded-pill border border-white/15 bg-white/5 px-2.5 py-1 text-[12px] text-[#EFE5DA] transition-colors hover:border-[#E5C29F]/60 hover:bg-white/10"
                    >
                      <span className="font-mono text-[10px] text-[#E5C29F]">
                        0{item.position}
                      </span>
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>
                <Button
                  type="button"
                  data-testid="stage-add-full-look"
                  className="min-h-10 shrink-0 rounded-pill border-0 bg-[#E5C29F] px-4 text-[13px] font-medium text-[#1A120E] hover:bg-[#F0D3B5] disabled:bg-white/15 disabled:text-[#CFC3B8]"
                  disabled={!canAddFullLook || isAdding}
                  isLoading={isAdding}
                  onClick={addFullLook}
                >
                  Add full look to bag · {bundlePrice}
                </Button>
                {!canAddFullLook ? (
                  <p
                    data-testid="look-add-disabled-reason"
                    className="sr-only"
                  >
                    {addFullLookReason}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {activeLook ? (
        <ProgressiveLookPieces
          look={activeLook}
          activePieceId={activePieceId}
          activeColor={activeColorByLook[activeLook.id] ?? null}
          selections={selections}
          foldedByItemId={foldedByItemId}
          reducedMotion={reducedMotion}
          show3dTryOn={settings.show_3d_tryon ?? true}
          skinTone={settings.mannequin_skin_tone ?? "warm-brown"}
          previewFocusMode={previewFocusMode}
          onPreviewFocusChange={setPreviewFocusMode}
          hasFocusedPiece={hasFocusedPiece}
          manualBodySize={manualBodySizeByLook[activeLook.id]}
          onManualBodySizeChange={(size) =>
            setManualBodySizeByLook((prev) => ({
              ...prev,
              [activeLook.id]: size,
            }))
          }
          busy={isAdding}
          error={addError}
          bundlePrice={bundlePrice}
          canAdd={canAddFullLook}
          disabledReason={addFullLookReason}
          onSelectPiece={(itemId) => {
            setIsPaused(true)
            setActivePieceId(itemId)
            setHasFocusedPiece(true)
            setPreviewFocusMode("auto")
          }}
          onToggleFold={(itemId) => {
            setIsPaused(true)
            const nextFolded = !foldedByItemId[itemId]
            setFoldedByItemId((previous) => ({
              ...previous,
              [itemId]: nextFolded,
            }))
            if (!nextFolded) {
              setActivePieceId(itemId)
              setHasFocusedPiece(true)
              setPreviewFocusMode("auto")
            }
          }}
          onOptionChange={(itemId, optionId, value) => {
            const item = activeLook.items.find(({ id }) => id === itemId)
            if (item) {
              changeOption(itemId, item.product, optionId, value)
            }
          }}
          onAdd={addFullLook}
        />
      ) : null}

      {addedCart ? (
        <CartSheet
          cart={addedCart}
          onClose={() => setAddedCart(null)}
          openOnDesktop
        />
      ) : null}
    </section>
  )
}
