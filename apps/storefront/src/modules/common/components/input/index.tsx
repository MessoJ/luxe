import { Label, clx } from "@modules/common/components/ui"
import { AlertCircle } from "lucide-react"
import React, { useEffect, useImperativeHandle, useState } from "react"

import Eye from "@modules/common/icons/eye"
import EyeOff from "@modules/common/icons/eye-off"

type InputProps = Omit<
  Omit<React.InputHTMLAttributes<HTMLInputElement>, "size">,
  "placeholder"
> & {
  label: string
  errors?: Record<string, unknown>
  touched?: Record<string, unknown>
  error?: string | null
  hint?: string | null
  name: string
  topLabel?: string
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      type,
      name,
      id,
      label,
      errors: _errors,
      touched: _touched,
      error,
      hint,
      required,
      topLabel,
      className,
      ...props
    },
    ref
  ) => {
    const inputRef = React.useRef<HTMLInputElement>(null)
    const [showPassword, setShowPassword] = useState(false)
    const [inputType, setInputType] = useState(type)

    useEffect(() => {
      if (type === "password" && showPassword) {
        setInputType("text")
      }

      if (type === "password" && !showPassword) {
        setInputType("password")
      }
    }, [type, showPassword])

    useImperativeHandle(ref, () => inputRef.current!)

    const fieldId = id || name
    const errorId = `${fieldId}-error`
    const hintId = `${fieldId}-hint`
    const hasError = Boolean(error && error.trim())
    const describedBy = hasError ? errorId : hint ? hintId : undefined

    return (
      <div className="flex w-full flex-col gap-y-1.5">
        {topLabel && (
          <span className="txt-compact-medium-plus">{topLabel}</span>
        )}
        <Label
          htmlFor={fieldId}
          className="text-[13px] leading-[18px] text-ink-muted"
        >
          {label}
          {required && (
            <span aria-hidden="true" className="text-danger">
              {" "}
              *
            </span>
          )}
        </Label>
        <div className="relative w-full">
          <input
            type={inputType}
            name={name}
            id={fieldId}
            required={required}
            aria-invalid={hasError || undefined}
            aria-describedby={describedBy}
            className={clx(
              "h-11 w-full rounded-tile border bg-surface px-4 text-[15px] leading-[22px] text-ink transition-colors focus:outline-none focus:ring-2",
              hasError
                ? "border-danger focus:border-danger focus:ring-danger/20"
                : "border-line focus:border-ink focus:ring-ink/20",
              type === "password" && "pr-11",
              className
            )}
            {...props}
            ref={inputRef}
          />
          {type === "password" && (
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              {showPassword ? <Eye /> : <EyeOff />}
            </button>
          )}
        </div>
        {hasError ? (
          <p
            id={errorId}
            role="alert"
            className="flex items-start gap-1.5 text-[12px] leading-[17px] text-danger"
          >
            <AlertCircle
              size={13}
              aria-hidden="true"
              className="mt-0.5 shrink-0"
            />
            <span>{error}</span>
          </p>
        ) : hint ? (
          <p id={hintId} className="text-[12px] leading-[17px] text-ink-muted">
            {hint}
          </p>
        ) : null}
      </div>
    )
  }
)

Input.displayName = "Input"

export default Input
