"use client"

import { Dialog, DialogPanel, DialogTitle } from "@headlessui/react"
import { retrieveBraSizeGuide, type BraSizeGuide } from "@lib/data/size-guide"
import { useState } from "react"

type SizeRecommendation = {
  band: number
  cup: BraSizeGuide["cup_conversions"][number]
}

function findCup(guide: BraSizeGuide, index: number) {
  return guide.cup_conversions.find((cup) => cup.index === index)
}

function formatSize(
  guide: BraSizeGuide,
  recommendation: SizeRecommendation,
  system: "us" | "uk" | "eu"
) {
  const band =
    system === "eu"
      ? recommendation.band + guide.eu_band_offset
      : recommendation.band

  return `${band}${recommendation.cup[system]}`
}

export default function SizeGuide() {
  const [isOpen, setIsOpen] = useState(false)
  const [guide, setGuide] = useState<BraSizeGuide | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [underbust, setUnderbust] = useState("")
  const [bust, setBust] = useState("")
  const [unit, setUnit] = useState<"in" | "cm">("cm")
  const [result, setResult] = useState<{
    recommendation: SizeRecommendation
    smallerBand: SizeRecommendation | null
    largerBand: SizeRecommendation | null
  } | null>(null)

  const openGuide = async () => {
    setIsOpen(true)
    if (guide) {
      return
    }

    setError(null)
    setIsLoading(true)
    try {
      setGuide(await retrieveBraSizeGuide())
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "The size guide data is unavailable. Try again."
      )
    } finally {
      setIsLoading(false)
    }
  }

  const findSize = () => {
    if (!guide) {
      return
    }

    setError(null)
    setResult(null)
    const underbustValue = Number(underbust)
    const bustValue = Number(bust)
    if (
      !Number.isFinite(underbustValue) ||
      !Number.isFinite(bustValue) ||
      underbustValue <= 0 ||
      bustValue <= underbustValue
    ) {
      setError("Enter a valid underbust and a larger bust measurement.")
      return
    }

    const scale = unit === "cm" ? guide.inches_per_centimeter : 1
    const underbustInches = underbustValue * scale
    const bustDifferenceInches = (bustValue - underbustValue) * scale
    const range = guide.band_ranges_inches.find(
      (entry) =>
        underbustInches > entry.lower_exclusive &&
        underbustInches <= entry.upper_inclusive
    )
    if (!range) {
      setError(
        "These measurements fall outside the available guide. Try a nearby size and check the fit."
      )
      return
    }

    const cupIndex =
      guide.reference_cup_index +
      Math.round(
        bustDifferenceInches -
          guide.reference_bust_difference_inches +
          (guide.reference_band - range.band) / guide.band_step_inches
      )
    const cup = findCup(guide, cupIndex)
    if (!cup) {
      setError(
        "These measurements fall outside the available cup range. Try a nearby size and check the fit."
      )
      return
    }

    const bands = guide.band_ranges_inches.map((entry) => entry.band)
    const currentBandIndex = bands.indexOf(range.band)
    const smallerBand = bands[currentBandIndex - 1]
    const largerBand = bands[currentBandIndex + 1]
    const upCup = findCup(guide, cupIndex + 1)
    const downCup = findCup(guide, cupIndex - 1)

    setResult({
      recommendation: { band: range.band, cup },
      smallerBand:
        smallerBand && upCup
          ? { band: smallerBand, cup: upCup }
          : null,
      largerBand:
        largerBand && downCup
          ? { band: largerBand, cup: downCup }
          : null,
    })
  }

  return (
    <>
      <button
        type="button"
        onClick={openGuide}
        className="min-h-11 text-[13px] leading-[18px] text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      >
        Size guide
      </button>
      <Dialog
        open={isOpen}
        onClose={() => setIsOpen(false)}
        className="relative z-[75]"
      >
        <div className="fixed inset-0 bg-ink/40" aria-hidden="true" />
        <div className="fixed inset-0 flex items-end justify-center p-0 md:items-center md:p-6">
          <DialogPanel className="max-h-[90dvh] w-full overflow-y-auto rounded-t-sheet bg-surface px-5 pb-[calc(var(--safe-bottom)+24px)] pt-6 shadow-sheet md:max-w-xl md:rounded-card md:p-8">
            <div className="flex items-start justify-between gap-5">
              <div>
                <DialogTitle className="text-xl font-bold leading-[26px] text-ink">
                  Find your bra size
                </DialogTitle>
                <p className="mt-2 text-[13px] leading-[18px] text-ink-muted">
                  A starting point from your measurements. Fit varies by style.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close size guide"
                className="flex size-11 shrink-0 items-center justify-center rounded-pill text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              >
                <span aria-hidden="true">×</span>
              </button>
            </div>

            {isLoading ? (
              <p className="mt-8 text-[15px] leading-[22px] text-ink-muted" role="status">
                Loading size guide…
              </p>
            ) : error && !guide ? (
              <div className="mt-8">
                <p className="text-[15px] leading-[22px] text-danger" role="alert">
                  {error}
                </p>
                <button
                  type="button"
                  onClick={openGuide}
                  className="mt-4 min-h-11 text-[15px] font-semibold text-ink underline underline-offset-4"
                >
                  Try again
                </button>
              </div>
            ) : guide ? (
              <div className="mt-7">
                <div className="mb-4 flex items-end justify-between gap-4">
                  <p className="text-[13px] leading-[18px] text-ink-muted">
                    Measure snugly under your bust and around the fullest part.
                  </p>
                  <label className="flex min-h-11 items-center gap-2 text-[13px] text-ink">
                    <span>Units</span>
                    <select
                      value={unit}
                      onChange={(event) =>
                        setUnit(event.target.value as "in" | "cm")
                      }
                      className="min-h-11 rounded-tile border border-line bg-surface px-2 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                    >
                      {guide.measurement_units.map((measurementUnit) => (
                        <option key={measurementUnit} value={measurementUnit}>
                          {measurementUnit}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="flex flex-col gap-2 text-[13px] font-semibold leading-[18px] text-ink">
                    Underbust ({unit})
                    <input
                      type="number"
                      min="1"
                      step="any"
                      inputMode="decimal"
                      value={underbust}
                      onChange={(event) => setUnderbust(event.target.value)}
                      className="min-h-12 rounded-tile border border-line bg-surface px-3 text-[15px] font-normal text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                      aria-describedby={error ? "size-guide-error" : undefined}
                    />
                  </label>
                  <label className="flex flex-col gap-2 text-[13px] font-semibold leading-[18px] text-ink">
                    Full bust ({unit})
                    <input
                      type="number"
                      min="1"
                      step="any"
                      inputMode="decimal"
                      value={bust}
                      onChange={(event) => setBust(event.target.value)}
                      className="min-h-12 rounded-tile border border-line bg-surface px-3 text-[15px] font-normal text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                      aria-describedby={error ? "size-guide-error" : undefined}
                    />
                  </label>
                </div>
                {error ? (
                  <p
                    className="mt-3 text-[13px] leading-[18px] text-danger"
                    id="size-guide-error"
                    role="alert"
                  >
                    {error}
                  </p>
                ) : null}
                <button
                  type="button"
                  onClick={findSize}
                  className="mt-5 min-h-12 w-full rounded-pill bg-ink px-5 text-[15px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                >
                  Find my size
                </button>
                {result ? (
                  <div className="mt-6 border-t border-line pt-5" aria-live="polite">
                    <p className="text-[13px] leading-[18px] text-ink-muted">
                      Suggested starting size
                    </p>
                    <p className="mt-1 text-[28px] font-bold leading-8 text-ink">
                      {formatSize(guide, result.recommendation, "uk")}
                      <span className="ml-2 text-[15px] font-normal text-ink-muted">
                        UK
                      </span>
                    </p>
                    <p className="mt-2 text-[13px] leading-[18px] text-ink-muted">
                      US {formatSize(guide, result.recommendation, "us")} · EU{" "}
                      {formatSize(guide, result.recommendation, "eu")}
                    </p>
                    {result.smallerBand || result.largerBand ? (
                      <p className="mt-4 text-[13px] leading-[18px] text-ink">
                        Sister sizes keep a similar cup volume:{" "}
                        {result.smallerBand
                          ? `${formatSize(guide, result.smallerBand, "uk")} for a firmer band`
                          : null}
                        {result.smallerBand && result.largerBand ? " or " : ""}
                        {result.largerBand
                          ? `${formatSize(guide, result.largerBand, "uk")} for a roomier band`
                          : null}
                        .
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}
          </DialogPanel>
        </div>
      </Dialog>
    </>
  )
}
