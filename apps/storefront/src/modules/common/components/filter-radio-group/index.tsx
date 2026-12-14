import { Label, RadioGroup, Text, clx } from "@modules/common/components/ui"
type FilterRadioGroupProps = {
  title: string
  items: {
    value: string
    label: string
  }[]
  value: string
  handleChange: (value: string) => void
  "data-testid"?: string
}

const FilterRadioGroup = ({
  title,
  items,
  value,
  handleChange,
  "data-testid": dataTestId,
}: FilterRadioGroupProps) => {
  return (
    <div className="flex flex-col gap-2">
      <Text className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
        {title}
      </Text>
      <RadioGroup
        data-testid={dataTestId}
        className="no-scrollbar flex flex-row flex-nowrap items-center gap-2 overflow-x-auto pb-1 md:flex-wrap md:overflow-visible"
      >
        {items?.map((i) => {
          const active = i.value === value
          return (
            <div key={i.value} className="flex shrink-0 items-center">
              <RadioGroup.Item
                checked={active}
                onChange={() => handleChange(i.value)}
                className="sr-only peer"
                id={i.value}
                value={i.value}
              />
              <Label
                htmlFor={i.value}
                className={clx(
                  "inline-flex min-h-10 shrink-0 cursor-pointer items-center whitespace-nowrap rounded-pill border px-4 text-[13px] font-medium transition-colors",
                  active
                    ? "border-ink bg-ink text-ink-inverse"
                    : "border-line bg-surface text-ink hover:border-line-strong"
                )}
                data-testid="radio-label"
                data-active={active}
              >
                {i.label}
              </Label>
            </div>
          )
        })}
      </RadioGroup>
    </div>
  )
}

export default FilterRadioGroup
