import { Checkbox, Label } from "@modules/common/components/ui"
import React, { type ChangeEventHandler } from "react"

type CheckboxProps = {
  checked?: boolean
  onChange?: ChangeEventHandler<HTMLInputElement>
  label: string
  name?: string
  id?: string
  'data-testid'?: string
}

const CheckboxWithLabel: React.FC<CheckboxProps> = ({
  checked = true,
  onChange,
  label,
  name,
  id,
  'data-testid': dataTestId
}) => {
  const checkboxId = id ?? name ?? "checkbox"

  return (
    <div className="flex items-center gap-3">
      <Checkbox
        className="shrink-0"
        id={checkboxId}
        checked={checked}
        onChange={onChange}
        name={name}
        data-testid={dataTestId}
      />
      <Label
        htmlFor={checkboxId}
        className="cursor-pointer !transform-none !txt-medium"
      >
        {label}
      </Label>
    </div>
  )
}

export default CheckboxWithLabel
