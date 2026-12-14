# Phase 4 reference implementation (owner-supplied)

This is a reference, not a drop-in: file names, import paths and helper names are placeholders. Adapt them to the repo's conventions, verify every library API against the installed versions (log the docs URLs in `docs/verification-log.md`), and keep all design values on the `design-spec.md` tokens.

Hard rules that still apply: no hardcoded looks, products, prices, stock, hotspots, thresholds, wording or intervals in components; no downloaded or generated model photos; placeholders are flagged in the database; paste raw test output for every claim.

---

## 0. What the current build gets wrong

Observation (from owner screenshots) | Cause | Fix in this document

Stage shows two small tiles with dots floating away from the pieces | Dots are positioned relative to the slide, not the piece tile | Section 5: dots live inside each tile (`relative`), percentages relative to that tile or the hero image

No blurred neighbours, no scale tween | Single static card, no scroll-driven tween | Section 4: Embla scroll-progress tween via a CSS variable

Look is called "Look 01" | Seed has no titles | Seed titles and labels from `docs/owner-inputs/looks-and-promotions.md` (Everyday Seamless Set, Midnight Lace Duo, Cozy Holiday Night-In; labels Bra / Panties, Bralette / Bikini, Pajama set / Boy shorts)

Stage bar floats over the images and the dock covers it | Overlay positioning, no page bottom padding | Section 12: stage bar is in normal flow; page padding reserves the dock

"Select a colour" while band is already selectable | Steps are not gated | Section 3: ordered steps, later steps locked until earlier ones are chosen

Band 32 struck through though only 32B/black is out of stock | Availability computed per band, not per colour and band | Section 3: availability from reachable variants given the current selection

Header shows "Bag (0)" above the header row | Header layout | Section 12

Media processing test: expected "ready", received "processing" | Status never leaves "processing" in some path | Section 11

---

## 1. Data contract

Everything the components render comes from the Looks module (Store API) and the settings API. Types:

```
// lib/looks/types.ts
export type ImageDerivative = {
  url: string
  width: number
  height: number
  format: "avif" | "webp" | "jpeg"
}

export type ImageAsset = {
  alt: string
  width: number // master dimensions, used for aspect ratio
  height: number
  blurDataUrl?: string
  derivatives: ImageDerivative[]
  isPlaceholder?: boolean
}

export type PieceVariant = {
  id: string
  inStock: boolean // computed server-side from inventory, reservations, backorder flag
  options: Record<string, string> // { Color: "Black", Band: "34", Cup: "C" }
}

export type LookPiece = {
  id: string
  label: string // "Bra", "Panties"
  productId: string
  productHandle: string
  productTitle: string
  price: number // KES, major units (Medusa v2 stores major units)
  compareAtPrice?: number | null
  image: ImageAsset
  optionOrder: string[] // from the product's option order, e.g. ["Color","Band","Cup"] or ["Color","Size"]
  optionValueOrder: Record<string, string[]> // option title -> values in catalog order
  optionSwatches?: Record<string, string> // colour name -> swatch hex, from product metadata
  variants: PieceVariant[]
}

export type Hotspot = { pieceId: string; x: number; y: number } // percent of the hero image, 0..100

export type Look = {
  id: string
  number: number
  title: string
  subtitle?: string | null
  heroImage?: ImageAsset | null
  hotspots: Hotspot[]
  bundlePrice: number
  compareAtPrice?: number | null
  currencyCode: string
  pieces: LookPiece[]
}

export type LookbookSettings = {
  autoplay: boolean
  intervalMs: number
  categoryPillsMinLooks: number
}
```

`optionOrder` and `optionValueOrder` must come from the product's own option and value ordering in the API. Do not hardcode "Band", "Cup" or size order in components.

---

## 2. Money

Medusa v2 stores amounts in major units (an order total of 2,150 is KES 2,150). Do not divide by 100. Confirm against the Store API response and add a unit test that pins this.

---

## 3. Availability logic (pure, unit-tested)

This replaces any per-band availability check. A value is available only if at least one in-stock variant matches the current selection plus that value.

```
// lib/looks/availability.ts
import type { LookPiece, PieceVariant } from "./types"

export type Selection = Record<string, string>

export function isReachable(variants: PieceVariant[], partial: Selection): boolean {
  return variants.some(
    (v) => v.inStock && Object.entries(partial).every(([k, val]) => v.options[k] === val)
  )
}

function orderedValues(piece: LookPiece, key: string): string[] {
  const declared = piece.optionValueOrder[key] ?? []
  const present = new Set(piece.variants.map((v) => v.options[key]).filter(Boolean))
  return declared.filter((value) => present.has(value))
}

export type Step = {
  key: string
  unlocked: boolean
  values: { value: string; available: boolean }[]
}

export function buildSteps(piece: LookPiece, selection: Selection): Step[] {
  return piece.optionOrder.map((key, i) => {
    const earlier = piece.optionOrder.slice(0, i)
    const unlocked = earlier.every((k) => Boolean(selection[k]))
    const base: Selection = {}
    for (const k of earlier) if (selection[k]) base[k] = selection[k]
    return {
      key,
      unlocked,
      values: orderedValues(piece, key).map((value) => ({
        value,
        available: isReachable(piece.variants, { ...base, [key]: value }),
      })),
    }
  })
}

export function resolveVariant(piece: LookPiece, selection: Selection): PieceVariant | null {
  if (!piece.optionOrder.every((k) => selection[k])) return null
  return (
    piece.variants.find(
      (v) => v.inStock && piece.optionOrder.every((k) => v.options[k] === selection[k])
    ) ?? null
  )
}

// After a choice changes, drop later choices that are no longer reachable.
export function pruneSelection(piece: LookPiece, selection: Selection, changedKey: string): Selection {
  const idx = piece.optionOrder.indexOf(changedKey)
  const next: Selection = {}
  for (let i = 0; i < piece.optionOrder.length; i++) {
    const key = piece.optionOrder[i]
    const value = selection[key]
    if (!value) break
    if (i <= idx || isReachable(piece.variants, { ...next, [key]: value })) next[key] = value
    else break
  }
  return next
}
```

Unit tests to write (use real Cloud bra data shape, not literals in components):

- Black selected, band 32: cup B unavailable, cup C available, band 32 itself available.
- Black and band 32 and cup B resolve to null.
- Changing colour prunes an unreachable band.
- A later step is `unlocked: false` until the earlier step is chosen.

---

## 4. Stage: Embla with a scroll-driven tween

```
// components/looks/use-stage-tween.ts
import { useEffect } from "react"
import type { EmblaCarouselType } from "embla-carousel"

// Writes --stage-d (0 = centred, 1 = one full slide away) on each slide node.
export function useStageTween(api: EmblaCarouselType | undefined) {
  useEffect(() => {
    if (!api) return
    const apply = () => {
      const progress = api.scrollProgress()
      const snaps = api.scrollSnapList()
      const nodes = api.slideNodes()
      const span = Math.max(snaps.length - 1, 1)
      snaps.forEach((snap, i) => {
        const node = nodes[i]
        if (!node) return
        const d = Math.min(Math.abs(snap - progress) * span, 1)
        node.style.setProperty("--stage-d", d.toFixed(3))
      })
    }
    apply()
    api.on("scroll", apply).on("reInit", apply).on("resize", apply)
    return () => {
      api.off("scroll", apply).off("reInit", apply).off("resize", apply)
    }
  }, [api])
}
```

```
// components/looks/use-autoplay.ts
import { useEffect } from "react"
import type { EmblaCarouselType } from "embla-carousel"

export function useAutoplay(opts: {
  api: EmblaCarouselType | undefined
  enabled: boolean
  paused: boolean
  intervalMs: number
}) {
  const { api, enabled, paused, intervalMs } = opts
  useEffect(() => {
    if (!api || !enabled || paused) return
    const id = window.setInterval(() => {
      if (document.hidden) return
      if (api.canScrollNext()) api.scrollNext()
      else api.scrollTo(0)
    }, intervalMs)
    return () => window.clearInterval(id)
  }, [api, enabled, paused, intervalMs])
}
```

CSS (tokens only). Put in the storefront global stylesheet:

```
.stage-slide {
  height: var(--stage-h);
  transform: scale(calc(1 - var(--stage-d, 0) * 0.14));
  opacity: calc(1 - var(--stage-d, 0) * 0.4);
  filter: blur(calc(var(--stage-d, 0) * 6px));
  transition: none; /* tween is scroll-driven, never time-driven */
}
:root { --stage-h: clamp(260px, 44svh, 520px); }
@media (min-width: 1024px) { :root { --stage-h: clamp(360px, 58vh, 640px); } }
@media (prefers-reduced-motion: reduce) { .stage-slide { filter: none; } }
```

Stage component skeleton:

```
// components/looks/look-stage.tsx
"use client"
import { useEffect, useState } from "react"
import useEmblaCarousel from "embla-carousel-react"
import { useReducedMotion } from "motion/react"
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react"
import type { Look, LookbookSettings } from "@/lib/looks/types"
import { useStageTween } from "./use-stage-tween"
import { useAutoplay } from "./use-autoplay"
import { useLookSelections } from "./use-look-selections"
import { LookCard } from "./look-card"
import { StageBar } from "./stage-bar"
import { LookOverlay } from "./look-overlay"

type Props = {
  looks: Look[] // every published look; the rail renders looks.length items
  settings: LookbookSettings
  formatMoney: (amount: number, currencyCode: string) => string
  addLookToCart: (input: { lookId: string; items: { pieceId: string; variantId: string }[] }) => Promise<void>
}

export function LookStage({ looks, settings, formatMoney, addLookToCart }: Props) {
  const reduced = useReducedMotion()
  const [viewportRef, api] = useEmblaCarousel({ align: "center", containScroll: false, loop: false })
  const [index, setIndex] = useState(0)
  const [userPaused, setUserPaused] = useState(!settings.autoplay)
  const [hold, setHold] = useState(false)
  const [overlay, setOverlay] = useState<{ pieceId: string | null } | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const selections = useLookSelections(looks)

  useStageTween(api)
  useEffect(() => {
    if (!api) return
    const onSelect = () => setIndex(api.selectedScrollSnap())
    onSelect()
    api.on("select", onSelect).on("reInit", onSelect)
    return () => { api.off("select", onSelect).off("reInit", onSelect) }
  }, [api])

  useAutoplay({
    api,
    enabled: settings.autoplay && !reduced && looks.length > 1,
    paused: userPaused || hold || overlay !== null,
    intervalMs: settings.intervalMs,
  })

  if (looks.length === 0) return null // empty state handled by the page
  const look = looks[index] ?? looks[0]
  const state = selections.forLook(look)

  async function handleAdd() {
    if (!state.complete) {
      setOverlay({ pieceId: state.firstIncomplete })
      return
    }
    setPending(true)
    setError(null)
    try {
      await addLookToCart({
        lookId: look.id,
        items: state.variants.map((v) => ({ pieceId: v.pieceId, variantId: v.variantId as string })),
      })
      setOverlay(null)
      // open the cart drawer here using the existing cart-sheet API
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't add this look. Try again.")
    } finally {
      setPending(false)
    }
  }

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Looks"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") api?.scrollPrev()
        if (e.key === "ArrowRight") api?.scrollNext()
      }}
      onMouseEnter={() => setHold(true)}
      onMouseLeave={() => setHold(false)}
      onFocus={() => setHold(true)}
      onBlur={() => setHold(false)}
      data-testid="look-stage"
    >
      {/* Category pills: render only when looks.length >= settings.categoryPillsMinLooks */}
      <div className="relative">
        <div ref={viewportRef} className="overflow-hidden">
          <div className="flex touch-pan-y">
            {looks.map((l, i) => (
              <div key={l.id} className="min-w-0 shrink-0 grow-0 basis-[68%] px-2 md:basis-[40%]" data-testid="look-slide">
                <div
                  className="stage-slide"
                  aria-hidden={i !== index}
                  onClick={() => i !== index && api?.scrollTo(i)}
                >
                  <LookCard
                    look={l}
                    active={i === index}
                    priority={i === 0}
                    onOpenPiece={(pieceId) => setOverlay({ pieceId })}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
        {looks.length > 1 && (
          <>
            <button type="button" aria-label="Previous look" onClick={() => api?.scrollPrev()} className="absolute left-2 top-1/2 -translate-y-1/2 grid size-11 place-items-center rounded-full bg-[var(--color-surface)] shadow-[var(--shadow-card)]">
              <ChevronLeft aria-hidden className="size-5" />
            </button>
            <button type="button" aria-label="Next look" onClick={() => api?.scrollNext()} className="absolute right-2 top-1/2 -translate-y-1/2 grid size-11 place-items-center rounded-full bg-[var(--color-surface)] shadow-[var(--shadow-card)]">
              <ChevronRight aria-hidden className="size-5" />
            </button>
          </>
        )}
      </div>

      {looks.length > 1 && (
        <div className="mt-3 flex items-center justify-between px-4">
          <ol className="flex gap-2" aria-label="Looks">
            {looks.map((l, i) => (
              <li key={l.id}>
                <button
                  type="button"
                  aria-label={`Look ${l.number}`}
                  aria-current={i === index}
                  onClick={() => api?.scrollTo(i)}
                  className={`grid size-11 place-items-center rounded-full text-[12px] ${i === index ? "bg-[var(--color-ink)] text-[var(--color-ink-inverse)]" : "bg-[var(--color-surface)] text-[var(--color-ink)]"}`}
                >
                  {String(l.number).padStart(2, "0")}
                </button>
              </li>
            ))}
          </ol>
          {settings.autoplay && !reduced && (
            <button type="button" aria-label={userPaused ? "Play looks" : "Pause looks"} aria-pressed={!userPaused} onClick={() => setUserPaused((p) => !p)} className="grid size-11 place-items-center rounded-full bg-[var(--color-surface)]">
              {userPaused ? <Play aria-hidden className="size-5" /> : <Pause aria-hidden className="size-5" />}
            </button>
          )}
        </div>
      )}

      <StageBar
        look={look}
        complete={state.complete}
        pending={pending}
        error={error}
        formatMoney={formatMoney}
        onOpen={() => setOverlay({ pieceId: null })}
        onAdd={handleAdd}
      />

      <LookOverlay
        look={look}
        open={overlay !== null}
        focusPieceId={overlay?.pieceId ?? null}
        selection={state.selection}
        complete={state.complete}
        pending={pending}
        error={error}
        formatMoney={formatMoney}
        onOpenChange={(open) => !open && setOverlay(null)}
        onSelect={(pieceId, key, value) => selections.select(look.id, pieceId, key, value)}
        onAdd={handleAdd}
      />
    </section>
  )
}
```

Notes for the agent:

- Rail items = `looks.length`. Never a literal six.
- Neighbours are `aria-hidden` and carry no interactive children (dots render only on the active slide).
- With one look: no arrows, no rail, no autoplay.
- Reduced motion: autoplay off, play/pause hidden, no motion-based pulse.

---

## 5. Look card and hotspot dots

```
// components/looks/hotspot-dot.tsx
import type { CSSProperties } from "react"

export function HotspotDot(props: { n: number; label: string; style: CSSProperties; onPress: () => void }) {
  const { n, label, style, onPress } = props
  return (
    <button
      type="button"
      aria-label={`Shop ${label}`}
      onClick={(e) => { e.stopPropagation(); onPress() }}
      style={{ ...style, transform: "translate(-50%, -50%)" }}
      className="absolute z-10 grid size-8 place-items-center rounded-full bg-[var(--color-surface)] text-[13px] font-medium text-[var(--color-ink)] shadow-[var(--shadow-card)] before:absolute before:-inset-2 before:content-[''] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-ink)] motion-safe:after:absolute motion-safe:after:inset-0 motion-safe:after:animate-ping motion-safe:after:rounded-full motion-safe:after:ring-1 motion-safe:after:ring-[var(--color-ink)]/30"
    >
      {n}
    </button>
  )
}
```

```
// components/looks/look-card.tsx
import type { Look } from "@/lib/looks/types"
import { ResponsiveImage } from "./responsive-image"
import { HotspotDot } from "./hotspot-dot"

export function LookCard(props: { look: Look; active: boolean; priority?: boolean; onOpenPiece: (pieceId: string) => void }) {
  const { look, active, priority, onOpenPiece } = props

  if (look.heroImage) {
    // Hero mode: dots use the coordinates stored by the admin editor (percent of the image).
    const { width, height } = look.heroImage
    return (
      <div className="relative mx-auto h-full" style={{ aspectRatio: `${width} / ${height}` }}>
        <ResponsiveImage image={look.heroImage} sizes="(min-width:1024px) 40vw, 70vw" priority={priority} className="h-full w-full rounded-[var(--radius-card)] object-cover" />
        {active &&
          look.hotspots.map((h) => {
            const i = look.pieces.findIndex((p) => p.id === h.pieceId)
            if (i < 0) return null
            return <HotspotDot key={h.pieceId} n={i + 1} label={look.pieces[i].label} style={{ left: `${h.x}%`, top: `${h.y}%` }} onPress={() => onOpenPiece(h.pieceId)} />
          })}
      </div>
    )
  }

  // Composed (placeholder) mode: one tile per piece, dots derived inside each tile. Nothing is stored.
  return (
    <div className="grid h-full items-stretch gap-3" style={{ gridTemplateColumns: `repeat(${look.pieces.length}, minmax(0, 1fr))` }}>
      {look.pieces.map((piece, i) => (
        <div key={piece.id} className="flex min-h-0 flex-col">
          <div className="relative min-h-0 flex-1 overflow-hidden rounded-[var(--radius-card)] bg-[var(--color-surface-muted)]">
            <ResponsiveImage image={piece.image} sizes="(min-width:1024px) 20vw, 34vw" priority={priority && i === 0} className="absolute inset-0 h-full w-full object-cover" />
            {active && <HotspotDot n={i + 1} label={piece.label} style={{ left: "50%", top: "45%" }} onPress={() => onOpenPiece(piece.id)} />}
          </div>
          <span className="mt-2 text-center text-[13px] text-[var(--color-ink-muted)]">{piece.label}</span>
        </div>
      ))}
    </div>
  )
}
```

```
// components/looks/responsive-image.tsx
// Serves the stored derivatives (AVIF, WebP, JPEG) with explicit dimensions.
// If the repo already has a wrapper around next/image for the media pipeline, use that instead.
import type { ImageAsset } from "@/lib/looks/types"

function srcSet(image: ImageAsset, format: "avif" | "webp" | "jpeg") {
  return image.derivatives.filter((d) => d.format === format).map((d) => `${d.url} ${d.width}w`).join(", ")
}

export function ResponsiveImage(props: { image: ImageAsset; sizes: string; className?: string; priority?: boolean }) {
  const { image, sizes, className, priority } = props
  const fallback = image.derivatives.find((d) => d.format === "jpeg") ?? image.derivatives[0]
  return (
    <picture>
      <source type="image/avif" srcSet={srcSet(image, "avif")} sizes={sizes} />
      <source type="image/webp" srcSet={srcSet(image, "webp")} sizes={sizes} />
      <img
        src={fallback?.url}
        alt={image.alt}
        width={image.width}
        height={image.height}
        sizes={sizes}
        className={className}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        style={image.blurDataUrl ? { backgroundImage: `url(${image.blurDataUrl})`, backgroundSize: "cover" } : undefined}
      />
    </picture>
  )
}
```

---

## 6. Selection state and stage bar

```
// components/looks/use-look-selections.ts
import { useCallback, useState } from "react"
import type { Look } from "@/lib/looks/types"
import { pruneSelection, resolveVariant, type Selection } from "@/lib/looks/availability"

type State = Record<string, Record<string, Selection>> // lookId -> pieceId -> selection

export function useLookSelections(looks: Look[]) {
  const [state, setState] = useState<State>({})

  const select = useCallback(
    (lookId: string, pieceId: string, key: string, value: string) => {
      const piece = looks.find((l) => l.id === lookId)?.pieces.find((p) => p.id === pieceId)
      if (!piece) return
      setState((prev) => {
        const current = prev[lookId]?.[pieceId] ?? {}
        const next = pruneSelection(piece, { ...current, [key]: value }, key)
        return { ...prev, [lookId]: { ...(prev[lookId] ?? {}), [pieceId]: next } }
      })
    },
    [looks]
  )

  const forLook = useCallback(
    (look: Look) => {
      const selection = state[look.id] ?? {}
      const variants = look.pieces.map((p) => ({
        pieceId: p.id,
        variantId: resolveVariant(p, selection[p.id] ?? {})?.id ?? null,
      }))
      const firstIncomplete = variants.find((v) => !v.variantId)?.pieceId ?? null
      return { selection, variants, firstIncomplete, complete: firstIncomplete === null }
    },
    [state]
  )

  return { select, forLook }
}
```

```
// components/looks/stage-bar.tsx
import type { Look } from "@/lib/looks/types"

export function StageBar(props: {
  look: Look
  complete: boolean
  pending: boolean
  error: string | null
  formatMoney: (amount: number, currencyCode: string) => string
  onOpen: () => void
  onAdd: () => void
}) {
  const { look, complete, pending, error, formatMoney, onOpen, onAdd } = props
  return (
    <div className="mx-4 mt-4 rounded-[var(--radius-card)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-card)]" data-testid="stage-bar">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-bold">{look.title}</h2>
          {look.subtitle ? <p className="text-[13px] text-[var(--color-ink-muted)]">{look.subtitle}</p> : null}
        </div>
        <div className="text-right">
          <div className="text-[17px] font-bold">{formatMoney(look.bundlePrice, look.currencyCode)}</div>
          {look.compareAtPrice ? <div className="text-[13px] text-[var(--color-ink-muted)] line-through">{formatMoney(look.compareAtPrice, look.currencyCode)}</div> : null}
        </div>
      </div>
      <div className="mt-3 grid gap-2">
        <button type="button" onClick={onOpen} className="min-h-11 rounded-full border border-[var(--color-line)] bg-[var(--color-surface)] px-4 text-[15px] font-medium">
          In this look
        </button>
        <button
          type="button"
          aria-disabled={!complete || pending}
          onClick={() => !pending && onAdd()}
          className={`min-h-12 rounded-full px-4 text-[15px] font-medium ${complete ? "bg-[var(--color-ink)] text-[var(--color-ink-inverse)]" : "bg-[var(--color-ink)]/55 text-[var(--color-ink-inverse)]"}`}
          data-testid="add-full-look"
        >
          {pending ? "Adding…" : `Add full look to bag · ${formatMoney(look.bundlePrice, look.currencyCode)}`}
        </button>
        <p role="status" className="min-h-5 text-[13px] text-[var(--color-ink-muted)]">
          {error ?? (complete ? "" : "Choose a colour and size for each piece.")}
        </p>
      </div>
    </div>
  )
}
```

Pressing "Add full look" while incomplete does not fail silently: the stage opens the drawer at the first incomplete piece (see `handleAdd`).

---

## 7. In this look drawer

```
// components/looks/look-overlay.tsx
"use client"
import { useEffect, useRef, useState } from "react"
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import type { Look } from "@/lib/looks/types"
import type { Selection } from "@/lib/looks/availability"
import { PiecePicker } from "./piece-picker"

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const update = () => setMatches(mq.matches)
    update()
    mq.addEventListener("change", update)
    return () => mq.removeEventListener("change", update)
  }, [query])
  return matches
}

type Props = {
  look: Look
  open: boolean
  focusPieceId: string | null
  selection: Record<string, Selection>
  complete: boolean
  pending: boolean
  error: string | null
  formatMoney: (amount: number, currencyCode: string) => string
  onOpenChange: (open: boolean) => void
  onSelect: (pieceId: string, key: string, value: string) => void
  onAdd: () => void
}

function Body(props: Props) {
  const { look, focusPieceId, selection, complete, pending, error, formatMoney, onSelect, onAdd } = props
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!focusPieceId) return
    ref.current?.querySelector(`[data-piece-id="${focusPieceId}"]`)?.scrollIntoView({ block: "start" })
  }, [focusPieceId])
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={ref} className="min-h-0 flex-1 overflow-y-auto px-4">
        {look.pieces.map((piece, i) => (
          <PiecePicker key={piece.id} piece={piece} index={i} selection={selection[piece.id] ?? {}} onSelect={(k, v) => onSelect(piece.id, k, v)} formatMoney={formatMoney} />
        ))}
      </div>
      <div className="border-t border-[var(--color-line)] px-4 pb-[calc(16px+env(safe-area-inset-bottom))] pt-3">
        <div className="flex items-baseline justify-between">
          <div>
            <div className="text-[15px] font-medium">Complete the look</div>
            <div className="text-[13px] text-[var(--color-ink-muted)]">{look.pieces.length} pieces</div>
          </div>
          <div className="text-right">
            {look.compareAtPrice ? <div className="text-[13px] text-[var(--color-ink-muted)] line-through">{formatMoney(look.compareAtPrice, look.currencyCode)}</div> : null}
            <div className="text-[17px] font-bold">{formatMoney(look.bundlePrice, look.currencyCode)}</div>
          </div>
        </div>
        <button type="button" aria-disabled={!complete || pending} onClick={() => !pending && complete && onAdd()} className={`mt-3 min-h-12 w-full rounded-full px-4 text-[15px] font-medium text-[var(--color-ink-inverse)] ${complete ? "bg-[var(--color-ink)]" : "bg-[var(--color-ink)]/55"}`}>
          {pending ? "Adding…" : "Add full look to bag"}
        </button>
        <p role="status" className="mt-2 min-h-5 text-[13px] text-[var(--color-ink-muted)]">{error ?? (complete ? "" : "Choose a colour and size for each piece.")}</p>
      </div>
    </div>
  )
}

export function LookOverlay(props: Props) {
  const desktop = useMediaQuery("(min-width: 1024px)")
  const header = (
    <>
      <span>In this look</span>
    </>
  )
  if (desktop) {
    return (
      <Sheet open={props.open} onOpenChange={props.onOpenChange}>
        <SheetContent side="right" className="flex w-[420px] flex-col p-0">
          <SheetHeader className="px-4 pt-4">
            <SheetTitle>{header}</SheetTitle>
            <SheetDescription>{props.look.title}</SheetDescription>
          </SheetHeader>
          <Body {...props} />
        </SheetContent>
      </Sheet>
    )
  }
  return (
    <Drawer open={props.open} onOpenChange={props.onOpenChange}>
      <DrawerContent className="flex max-h-[85svh] flex-col rounded-t-[var(--radius-sheet)]">
        <DrawerHeader>
          <DrawerTitle>{header}</DrawerTitle>
          <DrawerDescription>{props.look.title}</DrawerDescription>
        </DrawerHeader>
        <Body {...props} />
      </DrawerContent>
    </Drawer>
  )
}
```

```
// components/looks/piece-picker.tsx
import type { LookPiece } from "@/lib/looks/types"
import { buildSteps, type Selection } from "@/lib/looks/availability"

export function PiecePicker(props: {
  piece: LookPiece
  index: number
  selection: Selection
  onSelect: (key: string, value: string) => void
  formatMoney: (amount: number, currencyCode: string) => string
}) {
  const { piece, index, selection, onSelect } = props
  const steps = buildSteps(piece, selection)
  return (
    <section data-piece-id={piece.id} className="border-t border-[var(--color-line)] py-4 first:border-t-0">
      <header className="flex items-start gap-3">
        <span className="grid size-6 place-items-center rounded-full bg-[var(--color-surface-muted)] text-[12px]">{index + 1}</span>
        <div>
          <h3 className="text-[15px] font-medium">{piece.label}</h3>
          <p className="text-[13px] text-[var(--color-ink-muted)]">{piece.productTitle}</p>
        </div>
      </header>
      {steps.map((step, i) => (
        <fieldset key={step.key} disabled={!step.unlocked} className="mt-3 min-w-0">
          <legend className="text-[13px] font-medium">
            {step.key}
            {selection[step.key] ? <span className="ml-2 font-normal text-[var(--color-ink-muted)]">{selection[step.key]}</span> : null}
          </legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {step.values.map(({ value, available }) => {
              const selected = selection[step.key] === value
              const swatch = piece.optionSwatches?.[value]
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={selected}
                  aria-disabled={!available}
                  aria-label={available ? `${step.key} ${value}` : `${step.key} ${value}, unavailable`}
                  onClick={() => available && onSelect(step.key, value)}
                  className={[
                    "min-h-11 min-w-11 rounded-[var(--radius-tile)] border px-3 text-[13px]",
                    selected ? "border-[var(--color-ink)] bg-[var(--color-ink)] text-[var(--color-ink-inverse)]" : "border-[var(--color-line)] bg-[var(--color-surface)] text-[var(--color-ink)]",
                    available ? "" : "text-[var(--color-ink-faint)] line-through",
                  ].join(" ")}
                >
                  {swatch ? <span aria-hidden className="mr-2 inline-block size-3 rounded-full align-middle" style={{ background: swatch }} /> : null}
                  {value}
                </button>
              )
            })}
          </div>
          {!step.unlocked && i > 0 ? <p className="mt-1 text-[12px] text-[var(--color-ink-muted)]">Choose {steps[i - 1].key.toLowerCase()} first.</p> : null}
        </fieldset>
      ))}
    </section>
  )
}
```

Add to bag. Use the existing bundle-to-cart endpoint from the Phase 1 Looks module (do not invent a new one). Contract:

- Request: look id plus one `{ pieceId, variantId }` per piece.
- The server validates stock per SKU and prices the bundle. The client never computes the bundle price.
- Out-of-stock or invalid variant: HTTP 409/422 with a human message; the UI shows it in the `role="status"` line.
- Success: the cart contains one line per piece variant at the bundle price; revalidate the cart and update the dock badge.

---

## 8. Cart drawer: delivery progress and suggestions

```
// lib/cart/delivery-progress.ts
export type DeliveryProgress = { remaining: number; percent: number; reached: boolean; text: string }

export function deliveryProgress(input: {
  itemTotal: number // items after discounts, tax-inclusive, excluding shipping (use the cart's item_total; verify the field in the installed @medusajs/types)
  threshold: number // from settings
  belowTemplate: string // e.g. "{amount} away from free standard delivery"
  reachedTemplate: string
  formatMoney: (amount: number) => string
}): DeliveryProgress {
  const { itemTotal, threshold, belowTemplate, reachedTemplate, formatMoney } = input
  const remaining = Math.max(threshold - itemTotal, 0)
  const reached = remaining === 0
  const percent = threshold > 0 ? Math.min((itemTotal / threshold) * 100, 100) : 100
  return {
    remaining,
    percent,
    reached,
    text: reached ? reachedTemplate : belowTemplate.replace("{amount}", formatMoney(remaining)),
  }
}
```

Rules:

- Wording lives in settings. The reached text must not claim all delivery is free. Rush and Fargo Standard Upcountry are excluded, so use a template like "You've unlocked free standard delivery" and show a small note from settings: "Express and upcountry standard delivery are charged at their usual rate."
- Unit tests: 4,999 shows the below text with "1" remaining; 5,000 shows reached; discount applied first (6,000 items with a 1,200 discount is below the threshold).
- "Complete the look": Looks module first (the other pieces of looks containing items already in the cart that are not in the cart), then category-pair rules from settings via the Store API, capped at `maxSuggestions`. Never a literal list of products or pairs.
- Arrival estimate: from the selected method's cutoff and transit time (shipping option metadata). If no method is selected yet, show "Delivery options at checkout".
- Always show "Shipping calculated at checkout".

---

## 9. Storefront settings (admin-editable logic)

Schema (shared by the backend validation and the storefront parse):

```
// shared/storefront-settings.ts
import { z } from "zod"

export const StorefrontSettings = z.object({
  freeDelivery: z.object({
    threshold: z.number().int().positive(), // KES, major units
    belowTemplate: z.string().includes("{amount}"),
    reachedTemplate: z.string().min(1),
    exclusionNote: z.string().min(1),
  }),
  lookbook: z.object({
    autoplay: z.boolean(),
    intervalMs: z.number().int().min(3000).max(20000),
    categoryPillsMinLooks: z.number().int().min(1).max(50),
  }),
  completeTheLook: z.object({
    maxSuggestions: z.number().int().min(0).max(8),
    pairs: z.array(
      z.object({
        whenCategory: z.string().min(1),
        suggestCategories: z.array(z.string().min(1)).min(1),
      })
    ),
  }),
})
export type StorefrontSettings = z.infer<typeof StorefrontSettings>
```

Backend:

- A small Medusa module (verify the module, model and service APIs against the installed Medusa version) that stores one validated JSON document with a `version` and `updated_at`.
- `GET /store/storefront-settings` (public, `Cache-Control: public, s-maxage=60, stale-while-revalidate=300`). Returns the validated document.
- `GET` and `POST /admin/storefront-settings` (admin auth). `POST` validates with Zod, saves through a workflow (so a failed step rolls back), then calls the storefront revalidation endpoint.
- Seed the initial values from the owner inputs (threshold 5000; the wording; autoplay and interval; pill threshold 6; pair rules left empty until the owner fills them). The seed is the only place defaults live.

Storefront:

- Fetch with a cache tag: `fetch(url, { next: { tags: ["storefront-settings"] } })`, parse with the same Zod schema, and fail loudly in development if parsing fails.
- A route handler that revalidates the tag, protected by a shared secret from env (verify the `revalidateTag` signature for the installed Next version, since newer versions changed its arguments):

```
// app/api/revalidate/route.ts
import { revalidateTag } from "next/cache"
import { NextResponse } from "next/server"

export async function POST(req: Request) {
  const secret = req.headers.get("x-revalidate-secret")
  if (!secret || secret !== process.env.REVALIDATE_SECRET) {
    return NextResponse.json({ ok: false }, { status: 401 })
  }
  const { tag } = (await req.json()) as { tag?: string }
  if (!tag || !["storefront-settings", "looks"].includes(tag)) {
    return NextResponse.json({ ok: false }, { status: 400 })
  }
  revalidateTag(tag) // adjust to the installed Next version's signature
  return NextResponse.json({ ok: true })
}
```

Admin screen (Medusa Admin SDK, `defineRouteConfig` for the page, `@medusajs/ui` for controls; verify imports against the installed version): a form with the fields above, inline Zod errors, a preview line of the cart progress text, and Save.

---

## 10. Admin: Looks screen with hotspot editor

Page responsibilities:

- List of looks with number, title, published or draft, placeholder badge, reorder (drag or up/down buttons).
- Edit form: title, subtitle, pieces (product, label, order), bundle price and compare-at, publish toggle.
- Image upload for the hero image and the cutout through the File Module. The media pipeline (Section 11) produces the derivatives. Show processing, ready and failed states with a retry.
- Hotspot editor below the hero image.

The editor component is independent of the Admin SDK plumbing:

```
// admin/components/hotspot-editor.tsx
import { useRef, useState } from "react"

export type EditorHotspot = { pieceId: string; x: number; y: number }

const clamp = (n: number) => Math.min(100, Math.max(0, n))
const round2 = (n: number) => Math.round(n * 100) / 100

export function HotspotEditor(props: {
  imageUrl: string
  imageAlt: string
  pieces: { id: string; label: string }[]
  hotspots: EditorHotspot[]
  onChange: (next: EditorHotspot[]) => void
}) {
  const { imageUrl, imageAlt, pieces, hotspots, onChange } = props
  const ref = useRef<HTMLDivElement>(null)
  const [activePiece, setActivePiece] = useState(pieces[0]?.id ?? "")
  const [dragging, setDragging] = useState<string | null>(null)

  function pointToPercent(e: { clientX: number; clientY: number }) {
    const rect = ref.current!.getBoundingClientRect()
    return { x: round2(clamp(((e.clientX - rect.left) / rect.width) * 100)), y: round2(clamp(((e.clientY - rect.top) / rect.height) * 100)) }
  }
  function upsert(pieceId: string, pos: { x: number; y: number }) {
    const others = hotspots.filter((h) => h.pieceId !== pieceId)
    onChange([...others, { pieceId, ...pos }])
  }

  return (
    <div>
      <div role="radiogroup" aria-label="Piece to place" className="mb-2 flex flex-wrap gap-2">
        {pieces.map((p, i) => (
          <button key={p.id} type="button" role="radio" aria-checked={activePiece === p.id} onClick={() => setActivePiece(p.id)}>
            {i + 1}. {p.label}
            {hotspots.some((h) => h.pieceId === p.id) ? " (placed)" : ""}
          </button>
        ))}
      </div>
      <div
        ref={ref}
        className="relative inline-block max-w-full touch-none select-none"
        onPointerDown={(e) => { if (e.target === e.currentTarget || (e.target as HTMLElement).tagName === "IMG") upsert(activePiece, pointToPercent(e)) }}
        onPointerMove={(e) => { if (dragging) upsert(dragging, pointToPercent(e)) }}
        onPointerUp={() => setDragging(null)}
        onPointerLeave={() => setDragging(null)}
      >
        <img src={imageUrl} alt={imageAlt} className="block max-w-full" draggable={false} />
        {hotspots.map((h) => {
          const index = pieces.findIndex((p) => p.id === h.pieceId)
          if (index < 0) return null
          return (
            <button
              key={h.pieceId}
              type="button"
              aria-label={`Hotspot ${index + 1}: ${pieces[index].label}. Arrow keys move it. Delete removes it.`}
              style={{ left: `${h.x}%`, top: `${h.y}%`, transform: "translate(-50%, -50%)" }}
              className="absolute grid size-8 place-items-center rounded-full bg-white text-xs font-medium shadow"
              onPointerDown={(e) => { e.stopPropagation(); setActivePiece(h.pieceId); setDragging(h.pieceId); (e.target as HTMLElement).setPointerCapture(e.pointerId) }}
              onKeyDown={(e) => {
                const step = e.shiftKey ? 5 : 1
                if (e.key === "ArrowLeft") upsert(h.pieceId, { x: clamp(h.x - step), y: h.y })
                if (e.key === "ArrowRight") upsert(h.pieceId, { x: clamp(h.x + step), y: h.y })
                if (e.key === "ArrowUp") upsert(h.pieceId, { x: h.x, y: clamp(h.y - step) })
                if (e.key === "ArrowDown") upsert(h.pieceId, { x: h.x, y: clamp(h.y + step) })
                if (e.key === "Delete" || e.key === "Backspace") onChange(hotspots.filter((x) => x.pieceId !== h.pieceId))
              }}
            >
              {index + 1}
            </button>
          )
        })}
      </div>
    </div>
  )
}
```

Persist hotspots as `{ pieceId, x, y }` percentages with two decimals on the Looks module. Validate on the server: 0 to 100, pieceId belongs to the look, one hotspot per piece. Saving a hotspot revalidates the `looks` tag so the storefront updates without a redeploy. When a look has no hero image, the storefront derives dots from the composed layout and the editor shows "Upload a hero image to place hotspots".

Placeholders: the composed card and any temporary asset carry `is_placeholder: true`. The admin shows a badge. A launch check fails while a placeholder is published in production.

---

## 11. Fix for the media processing failure ("expected ready, received processing")

The status is stuck in `processing`. Find the cause with logging first, then fix. Likely causes, in order:

1. A code path returns early (for example the "coalesced" path returns the in-flight promise but never sets the final status for the newer request).
2. An error is swallowed before the `failed` status is written, so the row stays `processing`.
3. The serialization queue is broken by an earlier rejected promise, so later jobs never start.
4. The test asserts before the background job completes, or the job is never triggered in the test environment.
5. The image library is not available in the test environment.

Pattern that cannot get stuck:

```
// serialize per key; a failed task never blocks the next one
const chains = new Map<string, Promise<void>>()
export function runSerial<T>(key: string, task: () => Promise<T>): Promise<T> {
  const prev = chains.get(key) ?? Promise.resolve()
  const result = prev.then(task)
  const tail = result.then(() => undefined, () => undefined)
  chains.set(key, tail)
  void tail.then(() => { if (chains.get(key) === tail) chains.delete(key) })
  return result
}

// latest-wins: if a newer upload arrives while one is running, run once more afterwards
const running = new Map<string, { dirty: boolean; done: Promise<void> }>()
export function enqueueLatest(key: string, task: () => Promise<void>): Promise<void> {
  const existing = running.get(key)
  if (existing) { existing.dirty = true; return existing.done }
  const entry = { dirty: false, done: undefined as unknown as Promise<void> }
  running.set(key, entry)
  entry.done = (async () => {
    try {
      do { entry.dirty = false; await task() } while (entry.dirty)
    } finally {
      running.delete(key)
    }
  })()
  return entry.done
}
```

```
export async function processMedia(mediaId: string, deps: {
  setStatus: (id: string, status: "processing" | "ready" | "failed", error?: string) => Promise<void>
  readMaster: (id: string) => Promise<Buffer>
  variants: { name: string; width: number; format: "avif" | "webp" | "jpeg" }[] // from the owner-approved config, not literals
  render: (master: Buffer, v: { width: number; format: string }) => Promise<{ buffer: Buffer; width: number; height: number }>
  save: (id: string, name: string, format: string, out: { buffer: Buffer; width: number; height: number }) => Promise<void>
}) {
  await deps.setStatus(mediaId, "processing")
  try {
    const master = await deps.readMaster(mediaId)
    for (const v of deps.variants) {
      const out = await deps.render(master, v)
      await deps.save(mediaId, v.name, v.format, out)
    }
    await deps.setStatus(mediaId, "ready")
  } catch (error) {
    await deps.setStatus(mediaId, "failed", error instanceof Error ? error.message : String(error))
    throw error
  }
}
```

Tests:

```
import { vi, expect, it } from "vitest"

it("upload produces master and all variants and ends ready", async () => {
  const media = await uploadViaAdminApi(largeFixtureJpeg) // a real 2 MB+ file
  await vi.waitFor(async () => {
    const m = await getMedia(media.id)
    expect(m.status).toBe("ready")
  }, { timeout: 30_000, interval: 250 })
  const m = await getMedia(media.id)
  expect(m.derivatives.length).toBeGreaterThanOrEqual(expectedVariantCount)
})

it("failure ends failed with a message, never stuck processing", async () => {
  const media = await uploadViaAdminApi(corruptFile)
  await vi.waitFor(async () => expect((await getMedia(media.id)).status).toBe("failed"), { timeout: 30_000 })
})

it("replacing an image while processing ends ready with the newest master", async () => {
  /* upload A, immediately replace with B, wait for ready, assert derivatives come from B (hash or dimensions) */
})
```

Also write one test that calls `processMedia` directly with the real dependencies, so a failure tells you whether the logic or the triggering is broken. Log every status transition with the media id.

---

## 12. Layout rules

```
/* page content must never sit under the dock */
:root { --dock-height: 64px; }
.page-with-dock { padding-bottom: calc(var(--dock-height) + env(safe-area-inset-bottom, 0px) + 16px); }
```

- The stage bar is in normal flow below the stage; it is not absolutely positioned.
- At 390x844 the heading, stage, rail and the stage bar title and price must be visible in the first viewport. Reduce the heading margins and use the stage height variable above.
- Hide the category pills while `looks.length < settings.categoryPillsMinLooks`, and never render a visible horizontal scrollbar (`scrollbar-width: none` on the pill row when it is used).
- Desktop header: one row: logo, links, search, saved, account, bag with count. The bag is part of that row, not a floating element.
- Footer: list only the seven approved categories (read from the Store API) and remove the Medusa starter columns and default categories.

---

## 13. Tests for the Phase 4 gate

Use `data-testid` values: `look-stage`, `look-slide`, `stage-bar`, `add-full-look`.

```
// e2e/phase4-looks.spec.ts (outline; both projects, no skips)
test("scrub all looks", async ({ page }) => {
  await page.goto("/ke")
  const slides = page.getByTestId("look-slide")
  const count = await slides.count()
  const looksFromApi = await fetchLooksFromStoreApi()
  expect(count).toBe(looksFromApi.length)
  for (let i = 0; i < count; i++) {
    await page.getByRole("button", { name: `Look ${looksFromApi[i].number}` }).click()
    await expect(page.getByTestId("stage-bar")).toContainText(looksFromApi[i].title)
  }
})

test("mixed sizes, add full look, reload, cart has both SKUs at bundle price", async ({ page }) => {
  // open drawer, pick colour then size for piece 1 and piece 2 (different sizes), add
  // reload, read the real cart through the Store API, assert:
  //  - one line per piece with the chosen variant ids
  //  - the combined price equals look.bundlePrice from the Store API
})

test("out-of-stock combination is rejected by the API", async ({ request }) => {
  // POST the bundle-to-cart endpoint with BRA-CLD-BLK-32B's variant id; expect 4xx and no cart line
})

test("band availability follows colour", async ({ page }) => {
  // choose Black: band 32 is available (only cup B is out); choose band 32: cup B marked unavailable, cup C available
})

test("hotspot tap opens the correct piece", async ({ page }) => { /* tap dot 2, drawer scrolls to piece 2 */ })

test("admin hotspot change moves the dot on the storefront", async ({ page, request }) => {
  // PATCH the hotspot via the Admin API, wait for revalidation, compare the dot's left/top percent
})

test("keyboard, pause, reduced motion", async ({ page }) => {
  // ArrowRight moves the stage; pause button stops autoplay; with reducedMotion: "reduce" there is no autoplay and no play button
})

test("cart drawer progress", async ({ page }) => {
  // subtotal below 5000: text matches the template with the remaining amount; at or above: reached text; excluded methods never show the free wording
})
```

Also add the Axe scan on the home page, the drawer open, and the cart drawer, at both viewports.

---

## 14. Order of work

1. Fix the media processing failure (Section 11) and show the passing test output.
2. Seed look titles and labels from the owner inputs; add the settings module and API (Section 9).
3. Availability logic and its unit tests (Section 3).
4. Stage, card, dots, stage bar (Sections 4 to 6) with the layout fixes (Section 12).
5. Drawer (Section 7).
6. Cart drawer progress, suggestions, arrival estimate (Section 8).
7. Admin: Looks screen with the hotspot editor, Storefront Settings screen (Sections 9 and 10).
8. Phase 4 tests (Section 13), full suite with zero skips, Lighthouse mobile for Home, screenshots beside the references with a deviation list.
9. Stop. Do not start Phase 5.