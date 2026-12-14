import { HttpTypes } from "@medusajs/types"
import { clx } from "@modules/common/components/ui"
import React from "react"

type OptionSelectProps = {
  option: HttpTypes.StoreProductOption
  current: string | undefined
  updateOption: (title: string, value: string) => void
  title: string
  name: string
  availableValues?: ReadonlySet<string>
  disabled: boolean
  "data-testid"?: string
}

const OptionSelect: React.FC<OptionSelectProps> = ({
  option,
  current,
  updateOption,
  title,
  name,
  availableValues,
  "data-testid": dataTestId,
  disabled,
}) => {
  const filteredOptions = (option.values ?? []).map((v) => v.value)
  const isColor = /^(color|colour|shade)$/i.test(title)
  const isSize = /^(size|band|cup)$/i.test(title)
  const colorValues: Record<string, string> = {
    Black: "#111111",
    "Midnight Black": "#111111",
    Cocoa: "#6F4E37",
    Espresso: "#3D2B1F",
    Caramel: "#B87333",
    Nude: "#C9A287",
    "Warm Nude": "#C9A287",
    Ivory: "#F5F0E6",
    Champagne: "#E8D6B2",
    Blush: "#D98D94",
    "Dusty Rose": "#C97A86",
    Burgundy: "#800020",
    "Crimson Tartan": "#8B1E2D",
    "Heather Grey": "#A7A7A7",
  }

  return (
    <fieldset className="flex flex-col gap-y-3" disabled={disabled}>
      <legend className="mb-2.5 text-[15px] font-semibold leading-[22px] text-ink">
        {title}
        {current ? (
          <span aria-hidden="true" className="ml-2 font-normal text-ink-muted">
            {current}
          </span>
        ) : null}
      </legend>
      <div
        className={clx(
          isColor
            ? "flex flex-wrap items-start gap-3"
            : isSize
              ? "grid grid-cols-5 gap-2"
              : "flex flex-wrap gap-2"
        )}
        data-testid={dataTestId}
      >
        {filteredOptions.map((v) => {
          const id = `${name}-${v}`.replace(/[^A-Za-z0-9_-]/g, "-")
          const valueDisabled = availableValues && !availableValues.has(v)
          const isSelected = v === current
          const swatch = colorValues[v]
          const stateClass = isColor
            ? "bg-surface text-ink"
            : isSelected
              ? "bg-ink text-ink-inverse"
              : valueDisabled
                ? "bg-surface text-ink-faint"
                : "bg-surface text-ink"

          return (
            <div
              key={v}
              className={isColor ? "flex flex-col items-center gap-1.5" : ""}
            >
              <input
                type="radio"
                id={id}
                name={name}
                value={v}
                checked={v === current}
                onChange={() => updateOption(option.id, v)}
                disabled={valueDisabled}
                aria-label={`${v}${valueDisabled ? ", unavailable" : ""}`}
                className="peer sr-only"
              />
              <label
                htmlFor={id}
                className={clx(
                  "relative flex min-h-12 cursor-pointer items-center justify-center border border-line px-2 text-[15px] leading-[22px] transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink peer-disabled:cursor-not-allowed",
                  stateClass,
                  {
                    "w-12 rounded-pill border-2 border-ink ring-2 ring-ink/20 p-1":
                      isColor && isSelected,
                    "w-12 rounded-pill border-line p-1":
                      isColor && !isSelected,
                    "grid-cols-5 rounded-tile": isSize,
                    "rounded-tile": !isColor && !isSize,
                    "hover:border-ink": !valueDisabled && !isSelected,
                  }
                )}
                data-testid="option-button"
                aria-disabled={valueDisabled || undefined}
              >
                {isColor ? (
                  <span
                    className="block size-9 rounded-pill border border-line"
                    style={{ backgroundColor: swatch ?? "var(--color-surface-muted)" }}
                    aria-hidden="true"
                  />
                ) : (
                  <>
                    {v}
                    {valueDisabled ? (
                      <span
                        className="absolute inset-x-1/2 top-1/2 h-px w-[calc(100%-12px)] -translate-x-1/2 -translate-y-1/2 rotate-[-35deg] bg-ink-faint"
                        aria-hidden="true"
                      />
                    ) : null}
                  </>
                )}
              </label>
              {isColor ? (
                <span className="text-[11px] leading-[14px] text-ink-muted">
                  {v}
                </span>
              ) : null}
            </div>
          )
        })}
      </div>
    </fieldset>
  )
}

export default OptionSelect
