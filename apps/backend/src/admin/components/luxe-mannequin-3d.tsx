import { useEffect, useMemo, useRef, useState } from "react"
import {
  resolveColorHex,
  slugifyFitSegment,
  toFitPreviewCategory,
  type Garment3dCoverage,
} from "../../lib/luxe-garment-3d"

export type AdminSkinTone = "warm-brown" | "deep" | "tan" | "fair"

const ADMIN_SKIN_TONES: { slug: AdminSkinTone; label: string; hex: string }[] = [
  { slug: "warm-brown", label: "Warm Brown", hex: "#764C38" },
  { slug: "deep", label: "Deep", hex: "#4D3124" },
  { slug: "tan", label: "Tan", hex: "#A8704B" },
  { slug: "fair", label: "Fair", hex: "#CE9B75" },
]

const ANGLES = [0, 45, 90, 135, 180, 225, 270, 315] as const

export type AdminFitSequence = {
  colorSlug: string
  skinToneSlug: string
  framesReady: boolean
}

export function AdminMannequin3DPreview({
  productId,
  coverage,
  fitSilhouette,
  colorName,
  colorHex,
  fallbackThumbnail,
  sequences = [],
}: {
  productId?: string
  coverage: Garment3dCoverage
  fitSilhouette?: string
  garmentType?: string
  fabric?: string
  colorName: string
  colorHex?: string
  fallbackThumbnail?: string | null
  sequences?: AdminFitSequence[]
}) {
  const [angleIndex, setAngleIndex] = useState(0)
  const [autoSpin, setAutoSpin] = useState(false)
  const [skinTone, setSkinTone] = useState<AdminSkinTone>("warm-brown")
  const dragStartRef = useRef<number | null>(null)

  const category = toFitPreviewCategory(coverage)
  const categoryLabel =
    category === "upper_only"
      ? "Upper fit"
      : category === "lower_only"
        ? "Lower fit"
        : "Full torso set"

  const resolvedHex = colorHex || resolveColorHex(colorName)
  const colorSlug = slugifyFitSegment(colorName || "Black")

  const matchedSequence = useMemo(
    () =>
      sequences.find(
        (seq) =>
          seq.colorSlug === colorSlug &&
          seq.skinToneSlug === skinTone &&
          seq.framesReady,
      ) ?? null,
    [colorSlug, sequences, skinTone],
  )

  const frameUrls = useMemo(() => {
    if (!productId || !matchedSequence) return []
    return ANGLES.map(
      (_, idx) =>
        `/admin/catalog-3d/${encodeURIComponent(productId)}/frames?color=${encodeURIComponent(colorSlug)}&skinTone=${encodeURIComponent(skinTone)}&frame=${idx}`,
    )
  }, [colorSlug, matchedSequence, productId, skinTone])

  // Preload active 8-frame turntable into browser cache
  useEffect(() => {
    for (const url of frameUrls) {
      const img = new Image()
      img.src = url
    }
  }, [frameUrls])

  useEffect(() => {
    if (!autoSpin || frameUrls.length === 0) return
    const timer = window.setInterval(() => {
      setAngleIndex((prev) => (prev + 1) % 8)
    }, 1500)
    return () => window.clearInterval(timer)
  }, [autoSpin, frameUrls.length])

  const activeFrameUrl =
    frameUrls[angleIndex] ?? fallbackThumbnail ?? null

  return (
    <div
      data-testid="admin-mannequin-3d-preview"
      data-coverage={category}
      className="relative overflow-hidden rounded-xl border border-white/15 bg-gradient-to-b from-[#231914] via-[#1B130F] to-[#130D0A] p-4 text-[#F7EFE6]"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-[#E5C29F]/40 bg-[#E5C29F]/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#E5C29F]">
            360° FIT PREVIEW
          </span>
          <span className="text-xs text-[#C8B9AB]">{categoryLabel}</span>
          {fitSilhouette ? (
            <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-medium text-[#D8CBC0]">
              {fitSilhouette.replace(/_/g, " ")}
            </span>
          ) : null}
          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-[#EFE5DA]">
            {frameUrls.length === 8
              ? `8/8 Turntable · ${ANGLES[angleIndex]}°`
              : "Studio fallback"}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setAutoSpin((s) => !s)}
          disabled={frameUrls.length === 0}
          className={`rounded-full border px-3 py-1 text-[11px] font-medium transition-colors ${
            autoSpin
              ? "border-[#E5C29F] bg-[#E5C29F] text-[#1A120E]"
              : "border-white/20 bg-white/5 text-[#F7EFE6] hover:bg-white/15 disabled:opacity-40"
          }`}
        >
          {autoSpin ? "Spinning" : "Spin"}
        </button>
      </div>

      <div
        role="region"
        aria-label="Interactive 360-degree studio garment fit preview"
        onPointerDown={(event) => {
          setAutoSpin(false)
          dragStartRef.current = event.clientX
          ;(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId)
        }}
        onPointerMove={(event) => {
          if (dragStartRef.current === null || frameUrls.length === 0) return
          const dx = event.clientX - dragStartRef.current
          if (Math.abs(dx) >= 28) {
            const steps = dx > 0 ? 1 : -1
            setAngleIndex((prev) => (prev + steps + 8) % 8)
            dragStartRef.current = event.clientX
          }
        }}
        onPointerUp={() => {
          dragStartRef.current = null
        }}
        onPointerCancel={() => {
          dragStartRef.current = null
        }}
        className="relative mx-auto aspect-[4/5] w-full max-w-[280px] select-none overflow-hidden rounded-xl border border-white/10 bg-[#19120F]"
        style={{ touchAction: "pan-y", cursor: frameUrls.length ? "grab" : "default" }}
      >
        {activeFrameUrl ? (
          <img
            src={activeFrameUrl}
            alt={`${colorName} ${categoryLabel} preview (${ANGLES[angleIndex]}°)`}
            draggable={false}
            className="h-full w-full object-cover object-center"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center p-6 text-center text-xs text-[#C8B9AB]">
            No studio contact sheet uploaded for {colorName} ({skinTone}).
          </div>
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-8 bottom-3 h-5 rounded-full bg-black/55 blur-md"
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
        <div className="flex items-center gap-1.5">
          <span
            className="inline-block size-2.5 rounded-full border border-white/40"
            style={{ backgroundColor: resolvedHex }}
          />
          <span className="text-[11px] font-medium text-[#EFE5DA]">
            {colorName}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {[
            { label: "Front", index: 0 },
            { label: "Side", index: 2 },
            { label: "Back", index: 4 },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              disabled={frameUrls.length === 0}
              onClick={() => {
                setAutoSpin(false)
                setAngleIndex(preset.index)
              }}
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                angleIndex === preset.index && frameUrls.length > 0
                  ? "border-[#E5C29F] bg-[#E5C29F] text-[#1A120E]"
                  : "border-white/20 bg-white/5 text-[#EFE5DA] hover:bg-white/15 disabled:opacity-40"
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5" role="group" aria-label="Model skin tone">
          {ADMIN_SKIN_TONES.map((tone) => (
            <button
              key={tone.slug}
              type="button"
              onClick={() => setSkinTone(tone.slug)}
              aria-label={`Skin tone ${tone.label}`}
              aria-pressed={skinTone === tone.slug}
              className={`size-5 rounded-full border-2 transition-transform ${
                skinTone === tone.slug
                  ? "scale-110 border-[#E5C29F]"
                  : "border-white/25 hover:scale-105"
              }`}
              style={{ backgroundColor: tone.hex }}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
