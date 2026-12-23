"use client"

import { ChevronLeft, ChevronRight, RotateCw } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import {
  BODY_SIZE_OPTIONS,
  FIT_PREVIEW_ANGLES,
  SKIN_TONES,
  getOpticalZoomForCategory,
  normalizeSkinTone,
  resolveColorHex,
  resolveStrictFitPreviewSource,
  toFitPreviewCategory,
  type FitPreviewCategory,
  type FitPreviewPieceBadge,
  type FitPreviewSizeTier,
  type FitPreviewSkinTone,
  type FitSilhouette,
  type Garment3dCoverage,
  type Garment3dFabric,
  type UnifiedManifestClient,
} from "@lib/3d/garment-config"
import { renderNeutralSilhouetteFrame } from "@lib/3d/shell-compositor"

export type PhotorealisticFitPreviewProps = {
  productId: string
  productSlug?: string
  fitSilhouette?: FitSilhouette
  category: FitPreviewCategory | Garment3dCoverage
  onCategoryChange?: (category: FitPreviewCategory) => void
  selectedColor: string
  selectedSkinTone?: FitPreviewSkinTone | string
  selectedBodySize?: FitPreviewSizeTier
  onBodySizeChange?: (size: FitPreviewSizeTier) => void
  fabric?: Garment3dFabric
  currentAngle?: number
  onAngleChange?: (angleDeg: number) => void
  onSkinToneChange?: (tone: FitPreviewSkinTone) => void
  lookId?: string
  pieces?: FitPreviewPieceBadge[]
  fallbackImages?: { url: string; alt?: string }[]
  compact?: boolean
  modalCompact?: boolean
  pinnedCompact?: boolean
  hideIfNo360?: boolean
  showFocusSwitcher?: boolean
  theme?: "light" | "dark"
  className?: string
  "data-testid"?: string
}

const ANGLE_STEP_COUNT = FIT_PREVIEW_ANGLES.length
// Luxury slow editorial spin: ~12 seconds per complete 360-degree turn
const FULL_TURN_DURATION_MS = 12_000

function toClosestAngleIndex(angleDeg: number | undefined): number {
  if (typeof angleDeg !== "number" || !Number.isFinite(angleDeg)) return 0
  const normalized = ((angleDeg % 360) + 360) % 360
  return Math.round(normalized / 45) % ANGLE_STEP_COUNT
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

function findPieceColors(
  pieces: FitPreviewPieceBadge[],
  selectedColor: string,
): {
  upperHex: string | null
  lowerHex: string | null
} {
  const defaultHex = resolveColorHex(selectedColor)
  let upperPiece: FitPreviewPieceBadge | undefined
  let lowerPiece: FitPreviewPieceBadge | undefined

  for (const piece of pieces) {
    const sil = piece.fitSilhouette
    const cat = piece.category ? toFitPreviewCategory(piece.category) : null
    if (
      sil === "seamless_bra" ||
      sil === "lace_bra" ||
      sil === "bralette" ||
      sil === "boob_tape" ||
      sil === "pajama_top" ||
      sil === "pajama_set" ||
      cat === "upper_only" ||
      /\b(bra|bralette|top)\b/i.test(piece.label)
    ) {
      upperPiece = upperPiece ?? piece
    } else if (
      sil === "seamless_brief" ||
      sil === "lace_bikini" ||
      sil === "thong" ||
      sil === "g_string" ||
      sil === "boyshort" ||
      sil === "boxer_short" ||
      sil === "pajama_bottom" ||
      cat === "lower_only" ||
      /\b(panty|panties|brief|bikini|thong|short|boxer|bottom)\b/i.test(piece.label)
    ) {
      lowerPiece = lowerPiece ?? piece
    }
  }

  const singleHex = pieces[0]?.colorHex ?? defaultHex
  return {
    upperHex: upperPiece?.colorHex ?? (pieces.length <= 1 ? singleHex : null),
    lowerHex: lowerPiece?.colorHex ?? (pieces.length <= 1 ? singleHex : null),
  }
}

export default function PhotorealisticFitPreview({
  productId,
  productSlug,
  fitSilhouette = "seamless_brief",
  category: rawCategory,
  onCategoryChange,
  selectedColor,
  selectedSkinTone,
  selectedBodySize,
  onBodySizeChange,
  fabric = "seamless_matte",
  currentAngle,
  onAngleChange,
  onSkinToneChange,
  lookId,
  pieces,
  fallbackImages = [],
  compact = false,
  modalCompact = false,
  pinnedCompact = false,
  hideIfNo360 = false,
  showFocusSwitcher = false,
  theme = "light",
  className = "",
  "data-testid": dataTestId = "photorealistic-fit-preview",
}: PhotorealisticFitPreviewProps) {
  const normalizedCategory = toFitPreviewCategory(rawCategory)
  const [manualSkinTone, setManualSkinTone] =
    useState<FitPreviewSkinTone | null>(null)
  const skinTone = manualSkinTone ?? normalizeSkinTone(selectedSkinTone)

  const [internalBodySize, setInternalBodySize] =
    useState<FitPreviewSizeTier>("m")
  const bodySize: FitPreviewSizeTier = selectedBodySize ?? internalBodySize

  const previewInstanceKey = lookId
    ? `look:${lookId}`
    : `product:${productId}`
  const [angleState, setAngleState] = useState<{
    key: string
    index: number
  }>(() => ({
    key: previewInstanceKey,
    index: toClosestAngleIndex(currentAngle),
  }))
  const internalAngleIndex =
    angleState.key === previewInstanceKey
      ? angleState.index
      : toClosestAngleIndex(currentAngle)
  const [autoSpin, setAutoSpin] = useState(false)
  const [spinPhase, setSpinPhase] = useState(0)
  const [gallerySelection, setGallerySelection] = useState<{
    key: string
    index: number
  }>({ key: "", index: 0 })
  const galleryKey = `${productId}:${selectedColor}`
  const galleryIndex =
    gallerySelection.key === galleryKey ? gallerySelection.index : 0
  const setGalleryIndex = (updater: (prev: number) => number) => {
    setGallerySelection((prev) => {
      const current = prev.key === galleryKey ? prev.index : 0
      return { key: galleryKey, index: updater(current) }
    })
  }
  const [liveV2Manifest, setLiveV2Manifest] = useState<
    UnifiedManifestClient | undefined
  >(undefined)
  const [compositedState, setCompositedState] = useState<{
    key: string
    frames: Record<number, string>
  }>({ key: "", frames: {} })

  const dragLastXRef = useRef<number | null>(null)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const [isNearViewport, setIsNearViewport] = useState(Boolean(modalCompact))
  const [warmAllAngles, setWarmAllAngles] = useState(false)

  useEffect(() => {
    if (isNearViewport) return
    const node = rootRef.current
    if (!node || typeof IntersectionObserver === "undefined") {
      setIsNearViewport(true)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsNearViewport(true)
          observer.disconnect()
        }
      },
      { rootMargin: "0px", threshold: 0.05 },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [isNearViewport])

  const effectivePieces = useMemo<FitPreviewPieceBadge[]>(() => {
    if (pieces && pieces.length > 0) return pieces
    return [
      {
        productId,
        productSlug,
        fitSilhouette,
        label:
          normalizedCategory === "upper_only"
            ? "Top"
            : normalizedCategory === "lower_only"
              ? "Bottom"
              : "Set",
        category: normalizedCategory,
        fabric,
        colorName: selectedColor,
        colorHex: resolveColorHex(selectedColor),
      },
    ]
  }, [
    fabric,
    fitSilhouette,
    normalizedCategory,
    pieces,
    productId,
    productSlug,
    selectedColor,
  ])

  useEffect(() => {
    if (!isNearViewport) return
    let active = true
    fetch("/fit-preview/manifest.json", { cache: "force-cache" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: UnifiedManifestClient | null) => {
        if (active && data?.silhouettes && data?.variants) {
          setLiveV2Manifest(data)
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [isNearViewport])

  const resolution = useMemo(
    () =>
      resolveStrictFitPreviewSource({
        productId,
        productSlug,
        fitSilhouette,
        fabric,
        category: normalizedCategory,
        selectedColor,
        selectedSizeTier: bodySize,
        pieces: effectivePieces,
        v2Manifest: liveV2Manifest,
      }),
    [
      bodySize,
      effectivePieces,
      fabric,
      fitSilhouette,
      liveV2Manifest,
      normalizedCategory,
      productId,
      productSlug,
      selectedColor,
    ],
  )

  const isTurntable = resolution.mode !== "gallery"
  const isGallery = resolution.mode === "gallery"
  const angleIndex =
    currentAngle !== undefined
      ? toClosestAngleIndex(currentAngle)
      : internalAngleIndex

  // Continuous requestAnimationFrame cross-dissolve loop during slow 360 spin
  useEffect(() => {
    if (!autoSpin || isGallery) return
    let rafId = 0
    let lastTs = performance.now()
    const startIdx = angleIndex
    let currentPhase = startIdx

    const tick = (now: number) => {
      const dt = Math.min(80, Math.max(0, now - lastTs))
      lastTs = now
      currentPhase =
        (currentPhase + (dt * ANGLE_STEP_COUNT) / FULL_TURN_DURATION_MS) %
        ANGLE_STEP_COUNT
      setSpinPhase(currentPhase)
      const quantized = Math.floor(currentPhase) % ANGLE_STEP_COUNT
      setAngleState({ key: previewInstanceKey, index: quantized })
      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
    // Intentionally reset spin start point only when autoSpin toggles on/off
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoSpin, isGallery, previewInstanceKey])

  const garmentAppearance = useMemo(
    () => findPieceColors(effectivePieces, selectedColor),
    [effectivePieces, selectedColor],
  )

  const compositeKey = useMemo(() => {
    if (resolution.mode !== "neutral_silhouette") return ""
    return [
      resolution.silhouetteId,
      resolution.sizeTier,
      skinTone,
      garmentAppearance.upperHex ?? "",
      garmentAppearance.lowerHex ?? "",
    ].join("|")
  }, [garmentAppearance, resolution, skinTone])

  // Render active neutral-grey silhouette angle first when near viewport, then yield via idle slices for remaining angles
  useEffect(() => {
    if (!isNearViewport || resolution.mode !== "neutral_silhouette") return
    let cancelled = false
    let pendingTimer:
      | { type: "idle"; id: number }
      | { type: "timeout"; id: ReturnType<typeof setTimeout> }
      | null = null
    const silId = resolution.silhouetteId
    const sizeTier = resolution.sizeTier
    const { upperHex, lowerHex } = garmentAppearance

    const cancelPending = () => {
      if (!pendingTimer) return
      if (pendingTimer.type === "idle" && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(pendingTimer.id)
      } else if (pendingTimer.type === "timeout") {
        clearTimeout(pendingTimer.id)
      }
      pendingTimer = null
    }

    const waitNextIdle = () =>
      new Promise<void>((resolve) => {
        if (typeof window !== "undefined" && "requestIdleCallback" in window) {
          pendingTimer = {
            type: "idle",
            id: window.requestIdleCallback(() => {
              pendingTimer = null
              resolve()
            }, { timeout: 250 }),
          }
        } else {
          pendingTimer = {
            type: "timeout",
            id: setTimeout(() => {
              pendingTimer = null
              resolve()
            }, 40),
          }
        }
      })

    const renderAngle = async (idx: number) => {
      try {
        const url = await renderNeutralSilhouetteFrame({
          silhouetteId: silId,
          category: normalizedCategory,
          bodySize: sizeTier,
          skinTone,
          angleIndex: idx,
          upperColorHex: upperHex,
          lowerColorHex: lowerHex,
        })
        if (!cancelled) {
          setCompositedState((prev) => {
            const base = prev.key === compositeKey ? prev.frames : {}
            if (base[idx] === url) return prev
            return { key: compositeKey, frames: { ...base, [idx]: url } }
          })
        }
      } catch {
        // Base studio image remains visible on decode fallback
      }
    }

    void renderAngle(angleIndex).then(() => {
      if (cancelled || !warmAllAngles) return
      const order = Array.from(
        { length: ANGLE_STEP_COUNT },
        (_, offset) => (angleIndex + offset) % ANGLE_STEP_COUNT,
      ).filter((idx) => idx !== angleIndex)
      ;(async () => {
        for (const idx of order) {
          if (cancelled) break
          await waitNextIdle()
          if (cancelled) break
          await renderAngle(idx)
        }
      })()
    })

    return () => {
      cancelled = true
      cancelPending()
    }
  }, [
    angleIndex,
    compositeKey,
    garmentAppearance,
    isNearViewport,
    normalizedCategory,
    resolution,
    skinTone,
    warmAllAngles,
  ])

  // Preload active raw frame first, warming remaining angles only on rotation interaction
  useEffect(() => {
    if (!isNearViewport) return
    const urls =
      resolution.mode === "variant_turntable"
        ? resolution.frames
        : resolution.mode === "neutral_silhouette"
          ? resolution.baseFrames
          : []
    const targets = warmAllAngles
      ? urls
      : urls[angleIndex]
        ? [urls[angleIndex]]
        : []
    for (const src of targets) {
      const img = new Image()
      img.src = src
    }
  }, [angleIndex, isNearViewport, resolution, warmAllAngles])

  const setAngle = (nextIdx: number) => {
    const wrapped =
      ((nextIdx % ANGLE_STEP_COUNT) + ANGLE_STEP_COUNT) % ANGLE_STEP_COUNT
    setAngleState({ key: previewInstanceKey, index: wrapped })
    setSpinPhase(wrapped)
    onAngleChange?.(FIT_PREVIEW_ANGLES[wrapped])
  }

  const activeCompositedFrames =
    compositedState.key === compositeKey ? compositedState.frames : {}

  const resolveFrameUrl = (idx: number): string | null => {
    if (resolution.mode === "variant_turntable") {
      return resolution.frames[idx] ?? null
    }
    if (resolution.mode === "neutral_silhouette") {
      return (
        activeCompositedFrames[idx] ?? resolution.baseFrames[idx] ?? null
      )
    }
    return null
  }

  const baseIdx = autoSpin && isTurntable ? Math.floor(spinPhase) % ANGLE_STEP_COUNT : angleIndex
  const nextIdx = (baseIdx + 1) % ANGLE_STEP_COUNT
  const crossAlpha =
    autoSpin && isTurntable ? smoothstep(0.18, 0.94, spinPhase - Math.floor(spinPhase)) : 0

  const primaryImageUrl = isGallery
    ? fallbackImages[galleryIndex % Math.max(1, fallbackImages.length)]?.url ?? null
    : resolveFrameUrl(baseIdx)
  const crossfadeNextUrl =
    autoSpin && isTurntable && crossAlpha > 0.01 ? resolveFrameUrl(nextIdx) : null

  const opticalZoom = getOpticalZoomForCategory(
    normalizedCategory,
    resolution.mode !== "gallery" && resolution.isFullTorso,
  )

  const activeSizeMeta =
    BODY_SIZE_OPTIONS.find((opt) => opt.key === bodySize) ??
    BODY_SIZE_OPTIONS[1]

  const activeImageAlt = isGallery
    ? fallbackImages[galleryIndex % Math.max(1, fallbackImages.length)]?.alt ??
      `${selectedColor} studio preview`
    : `${selectedColor} ${normalizedCategory.replace("_", " ")} fit preview (${activeSizeMeta.shortLabel}, ${FIT_PREVIEW_ANGLES[baseIdx]}°)`

  const categorySubtitle = isGallery
    ? "Studio gallery"
    : normalizedCategory === "upper_only"
      ? "Upper fit"
      : normalizedCategory === "lower_only"
        ? "Lower fit"
        : "Full torso set"

  const isDark = theme === "dark"
  const cardBg = isDark
    ? "border-white/15 bg-[#120D0B] text-[#F7EFE6]"
    : "border-line bg-surface-muted/85 text-ink"

  if (hideIfNo360 && isGallery) {
    return null
  }

  return (
    <div
      ref={rootRef}
      data-testid={dataTestId}
      data-coverage={normalizedCategory}
      data-silhouette={fitSilhouette}
      data-body-size={bodySize}
      data-fit-mode={isTurntable ? "turntable" : "gallery"}
      data-angle-deg={isTurntable ? FIT_PREVIEW_ANGLES[baseIdx] : 0}
      className={`relative overflow-hidden rounded-card border ${cardBg} ${className}`}
    >
      <div
        className={
          modalCompact
            ? "grid grid-cols-[100px_minmax(0,1fr)] items-center gap-x-2.5 gap-y-1 p-2"
            : compact || pinnedCompact
              ? "grid grid-cols-[120px_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 p-2.5 sm:grid-cols-[136px_minmax(0,1fr)] lg:block lg:p-0"
              : ""
        }
      >
        {/* Row 1 Header */}
        <div
          className={`flex flex-wrap items-center justify-between gap-1.5 ${
            modalCompact
              ? "col-start-2 row-start-1"
              : compact || pinnedCompact
                ? "col-start-2 row-start-1 lg:px-3.5 lg:pt-3"
                : "px-3.5 pt-3"
          }`}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-pill px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] ${
                isDark
                  ? "border border-[#E5C29F]/35 bg-[#E5C29F]/15 text-[#E5C29F]"
                  : "border border-line bg-surface text-ink"
              }`}
            >
              {isTurntable ? "360° FIT" : "STUDIO LOOK"}
            </span>
            <span
              className={`text-[11px] ${
                isDark ? "text-[#B6A79A]" : "text-ink-muted"
              }`}
            >
              {categorySubtitle}
            </span>
          </div>

          {isTurntable ? (
            <button
              type="button"
              onClick={() => {
                setWarmAllAngles(true)
                setAutoSpin((s) => !s)
              }}
              aria-pressed={autoSpin}
              aria-label="Toggle 360 spin"
              className={`inline-flex min-h-7 items-center gap-1 rounded-pill border px-2.5 text-[11px] font-medium transition-colors sm:min-h-8 ${
                autoSpin
                  ? isDark
                    ? "border-[#E5C29F] bg-[#E5C29F] text-[#1A120E]"
                    : "border-ink bg-ink text-ink-inverse"
                  : isDark
                    ? "border-white/20 bg-white/5 text-[#F7EFE6] hover:bg-white/15"
                    : "border-line bg-surface text-ink hover:border-line-strong"
              }`}
            >
              <RotateCw
                size={12}
                aria-hidden="true"
                className={autoSpin ? "animate-spin [animation-duration:10s]" : ""}
              />
              <span>{autoSpin ? "Spinning" : "Spin"}</span>
            </button>
          ) : null}
        </div>

        {/* Viewport Image Stage */}
        <div
          className={
            modalCompact
              ? "col-start-1 row-span-3 row-start-1"
              : compact || pinnedCompact
                ? "col-start-1 row-span-3 row-start-1 lg:px-3.5 lg:py-2"
                : "px-3.5 py-2.5"
          }
        >
          <div
            role="region"
            tabIndex={0}
            aria-label={
              isTurntable
                ? "Interactive 360-degree photorealistic fit preview. Drag or use arrow keys to rotate."
                : "Studio gallery preview. Use left and right arrows to browse photos."
            }
            onKeyDown={(event) => {
              if (event.key === "ArrowLeft") {
                event.preventDefault()
                setAutoSpin(false)
                setWarmAllAngles(true)
                if (isTurntable) setAngle(angleIndex - 1)
                else if (fallbackImages.length > 1) {
                  setGalleryIndex(
                    (i) => (i - 1 + fallbackImages.length) % fallbackImages.length,
                  )
                }
              } else if (event.key === "ArrowRight") {
                event.preventDefault()
                setAutoSpin(false)
                setWarmAllAngles(true)
                if (isTurntable) setAngle(angleIndex + 1)
                else if (fallbackImages.length > 1) {
                  setGalleryIndex((i) => (i + 1) % fallbackImages.length)
                }
              }
            }}
            onPointerDown={(event) => {
              setAutoSpin(false)
              setWarmAllAngles(true)
              dragLastXRef.current = event.clientX
              ;(event.currentTarget as HTMLElement).setPointerCapture?.(
                event.pointerId,
              )
            }}
            onPointerMove={(event) => {
              if (dragLastXRef.current === null) return
              const dx = event.clientX - dragLastXRef.current
              if (Math.abs(dx) < 22) return
              const step = dx > 0 ? 1 : -1
              dragLastXRef.current = event.clientX
              if (isTurntable) {
                setAngle(angleIndex + step)
              } else if (fallbackImages.length > 1) {
                setGalleryIndex(
                  (i) => (i + step + fallbackImages.length) % fallbackImages.length,
                )
              }
            }}
            onPointerUp={() => {
              dragLastXRef.current = null
            }}
            onPointerCancel={() => {
              dragLastXRef.current = null
            }}
            className={`relative mx-auto w-full select-none overflow-hidden rounded-tile border border-white/10 bg-[#19120F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C29F] ${
              modalCompact
                ? "aspect-[4/5] max-h-[132px] w-[100px]"
                : compact || pinnedCompact
                  ? "aspect-[4/5] w-full lg:max-h-[304px] lg:max-w-[244px]"
                  : "aspect-[4/5] max-h-[372px] max-w-[298px]"
            }`}
            style={{ touchAction: "pan-y", cursor: isTurntable ? "grab" : "default" }}
          >
            {/* Optical camera zoom wrapper (smooth transform for Full / Upper / Lower on unbroken full torso) */}
            <div
              className="relative size-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
              style={{
                transform: `scale(${opticalZoom.scale}) translate3d(0, ${opticalZoom.translateYPercent}%, 0)`,
              }}
            >
              {primaryImageUrl && isNearViewport ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={primaryImageUrl}
                  alt={activeImageAlt}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  className={`size-full object-cover ${
                    isTurntable ? "object-center" : "object-top"
                  }`}
                />
              ) : (
                <div className="flex size-full items-center justify-center p-4 text-center text-[12px] text-[#CFC3B8]">
                  {primaryImageUrl ? "Loading fit preview…" : "Studio photo unavailable"}
                </div>
              )}

              {crossfadeNextUrl && isNearViewport ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={crossfadeNextUrl}
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  style={{ opacity: crossAlpha }}
                  className="pointer-events-none absolute inset-0 size-full object-cover object-center"
                />
              ) : null}
            </div>

            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-4 bottom-1.5 h-3.5 rounded-full bg-black/55 blur-md"
            />

            {isTurntable ? (
              <>
                <div className="pointer-events-none absolute left-1.5 top-1.5 rounded-pill border border-white/15 bg-black/60 px-1.5 py-0.5 text-[9px] font-medium text-[#E5C29F] backdrop-blur-sm sm:text-[10px]">
                  {activeSizeMeta.shortLabel}
                </div>
                <div className="pointer-events-none absolute right-1.5 top-1.5 rounded-pill border border-white/15 bg-black/60 px-1.5 py-0.5 font-mono text-[9px] text-[#F7EFE6] backdrop-blur-sm sm:text-[10px]">
                  {FIT_PREVIEW_ANGLES[baseIdx]}°
                </div>
              </>
            ) : fallbackImages.length > 1 ? (
              <>
                <button
                  type="button"
                  aria-label="Previous studio angle"
                  onClick={(event) => {
                    event.stopPropagation()
                    setGalleryIndex(
                      (i) => (i - 1 + fallbackImages.length) % fallbackImages.length,
                    )
                  }}
                  className="absolute left-1.5 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-pill border border-white/20 bg-black/55 text-[#F7EFE6] hover:bg-black/75"
                >
                  <ChevronLeft size={14} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Next studio angle"
                  onClick={(event) => {
                    event.stopPropagation()
                    setGalleryIndex((i) => (i + 1) % fallbackImages.length)
                  }}
                  className="absolute right-1.5 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-pill border border-white/20 bg-black/55 text-[#F7EFE6] hover:bg-black/75"
                >
                  <ChevronRight size={14} aria-hidden="true" />
                </button>
              </>
            ) : null}
          </div>
        </div>

        {/* Framing Focus Switcher (shown on unbroken turntable sets) */}
        {isTurntable &&
        showFocusSwitcher &&
        effectivePieces.length >= 2 &&
        onCategoryChange ? (
          <div
            className={`flex flex-wrap items-center gap-1 ${
              compact || pinnedCompact
                ? "col-start-2 row-start-2 lg:justify-center lg:px-3.5 lg:pb-2"
                : "mt-2 justify-center px-3"
            }`}
            role="group"
            aria-label="Preview framing focus"
          >
            {(
              [
                { key: "full_set", label: "Full set" },
                { key: "upper_only", label: "Upper" },
                { key: "lower_only", label: "Lower" },
              ] as const
            ).map((item) => {
              const active = normalizedCategory === item.key
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={active}
                  data-testid={`fit-focus-${item.key}`}
                  onClick={() => onCategoryChange(item.key)}
                  className={`min-h-6 rounded-pill border px-2 text-[10px] font-medium transition-colors ${
                    active
                      ? isDark
                        ? "border-[#E5C29F] bg-[#E5C29F]/20 text-[#E5C29F]"
                        : "border-ink bg-ink text-ink-inverse"
                      : isDark
                        ? "border-white/15 bg-white/5 text-[#B6A79A] hover:text-[#F7EFE6]"
                        : "border-line bg-surface text-ink-muted hover:text-ink"
                  }`}
                >
                  {item.label}
                </button>
              )
            })}
          </div>
        ) : null}

        {/* Bottom Controls */}
        <div
          className={`space-y-1.5 ${
            modalCompact
              ? "col-start-2 row-start-3"
              : compact || pinnedCompact
                ? "col-start-2 row-start-3 lg:border-t lg:px-3.5 lg:py-2.5"
                : "border-t px-3.5 py-2.5"
          } ${isDark ? "border-white/10" : "border-black/10"}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-1">
            <div
              className={`flex flex-wrap gap-1 ${
                pinnedCompact ? "max-w-full truncate" : ""
              }`}
            >
              {effectivePieces.map((piece) => (
                <span
                  key={`${piece.label}-${piece.colorName}`}
                  data-testid="mannequin-piece-badge"
                  className={`inline-flex items-center gap-1 rounded-pill border px-1.5 py-0.5 text-[10px] font-medium sm:px-2 sm:text-[11px] ${
                    isDark
                      ? "border-white/15 bg-white/5 text-[#EFE5DA]"
                      : "border-line bg-surface text-ink"
                  }`}
                >
                  <span
                    className="inline-block size-2 shrink-0 rounded-full border border-black/25 sm:size-2.5"
                    style={{ backgroundColor: piece.colorHex }}
                    aria-hidden="true"
                  />
                  <span>
                    {piece.label}: {piece.colorName}
                  </span>
                </span>
              ))}
            </div>

            {isTurntable && !pinnedCompact ? (
              <div
                className="flex items-center gap-1"
                role="group"
                aria-label="Body fit proportion"
              >
                {BODY_SIZE_OPTIONS.map((opt) => {
                  const active = bodySize === opt.key
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      title={opt.hint}
                      aria-label={`${opt.shortLabel} (${opt.hint})`}
                      aria-pressed={active}
                      data-testid={`fit-size-${opt.key}`}
                      onClick={() => {
                        setInternalBodySize(opt.key)
                        onBodySizeChange?.(opt.key)
                      }}
                      className={`min-h-6 rounded-pill border px-1.5 text-[10px] font-medium transition-colors sm:px-2 ${
                        active
                          ? isDark
                            ? "border-[#E5C29F] bg-[#E5C29F] text-[#1A120E]"
                            : "border-ink bg-ink text-ink-inverse"
                          : isDark
                            ? "border-white/15 bg-white/5 text-[#B6A79A] hover:text-[#F7EFE6]"
                            : "border-line bg-surface text-ink-muted hover:text-ink"
                      }`}
                    >
                      {opt.shortLabel}
                    </button>
                  )
                })}
              </div>
            ) : null}
          </div>

          {isTurntable ? (
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div
                className="flex items-center gap-1"
                role="group"
                aria-label="View angle presets"
              >
                {[
                  { label: "Front", index: 0 },
                  { label: "Side", index: 2 },
                  { label: "Back", index: 4 },
                ].map((preset) => {
                  const active = baseIdx === preset.index
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setAutoSpin(false)
                        setWarmAllAngles(true)
                        setAngle(preset.index)
                      }}
                      className={`min-h-6 rounded-pill border px-2 text-[10px] font-medium transition-colors sm:min-h-7 sm:px-2.5 sm:text-[11px] ${
                        active
                          ? isDark
                            ? "border-[#E5C29F] bg-[#E5C29F] text-[#1A120E]"
                            : "border-ink bg-ink text-ink-inverse"
                          : isDark
                            ? "border-white/15 bg-white/5 text-[#D8CCC0] hover:bg-white/15"
                            : "border-line bg-surface text-ink hover:border-line-strong"
                      }`}
                    >
                      {preset.label}
                    </button>
                  )
                })}
              </div>

              <div
                className="flex items-center gap-1"
                role="group"
                aria-label="Model skin tone"
              >
                {SKIN_TONES.map((tone) => {
                  const active = skinTone === tone.key
                  return (
                    <button
                      key={tone.slug}
                      type="button"
                      onClick={() => {
                        setManualSkinTone(tone.key)
                        onSkinToneChange?.(tone.key)
                      }}
                      aria-label={`Model tone ${tone.key}`}
                      aria-pressed={active}
                      title={`Model tone: ${tone.key}`}
                      className="flex size-6 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink"
                    >
                      <span
                        aria-hidden="true"
                        className={`size-4 rounded-full border-2 transition-transform sm:size-5 ${
                          active
                            ? isDark
                              ? "scale-110 border-[#E5C29F]"
                              : "scale-110 border-ink"
                            : isDark
                              ? "border-white/25 hover:scale-105"
                              : "border-line-strong/40 hover:scale-105"
                        }`}
                        style={{ backgroundColor: tone.hex }}
                      />
                    </button>
                  )
                })}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
