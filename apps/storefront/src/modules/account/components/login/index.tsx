"use client"

import { login } from "@lib/data/customer"
import { validateEmail, validatePassword } from "@lib/util/form-validation"
import OAuthButtons from "@modules/account/components/oauth-buttons"
import { LOGIN_VIEW } from "@modules/account/templates/login-template"
import ErrorMessage from "@modules/checkout/components/error-message"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import Input from "@modules/common/components/input"
import { useActionState, useState } from "react"

type Props = {
  setCurrentView: (view: LOGIN_VIEW) => void
}

const Login = ({ setCurrentView }: Props) => {
  const [message, formAction] = useActionState(login, null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const clearFieldError = (name: string) => {
    setFieldErrors((prev) => {
      if (!prev[name]) return prev
      const next = { ...prev }
      delete next[name]
      return next
    })
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    const formData = new FormData(event.currentTarget)
    const email = String(formData.get("email") ?? "")
    const password = String(formData.get("password") ?? "")

    const errors: Record<string, string> = {}
    const emailErr = validateEmail(email)
    if (emailErr) errors.email = emailErr
    const passwordErr = validatePassword(password)
    if (passwordErr) errors.password = passwordErr

    if (Object.keys(errors).length > 0) {
      event.preventDefault()
      setFieldErrors(errors)
      const firstKey = Object.keys(errors)[0]
      const target = firstKey
        ? event.currentTarget.elements.namedItem(firstKey)
        : null
      if (target && "focus" in target && typeof target.focus === "function") {
        target.focus()
      }
      return
    }
    setFieldErrors({})
  }

  return (
    <div
      className="flex w-full flex-col items-center"
      data-testid="login-page"
    >
      <h1 className="font-serif text-[28px] font-normal leading-8 text-ink">
        Welcome back
      </h1>
      <p className="mt-2 mb-6 text-center text-[14px] leading-[20px] text-ink-muted">
        Sign in to view your orders and account details.
      </p>

      {message?.state === "verification_required" && (
        <div
          className="mb-5 w-full rounded-tile border border-line bg-canvas p-4 text-center text-[13px] leading-[19px] text-ink"
          data-testid="login-verification-message"
        >
          We sent a verification link to <strong>{message.email}</strong>.
          Please verify your email, then sign in.
        </div>
      )}

      <OAuthButtons mode="signin" />

      <form
        className="mt-4 w-full"
        action={formAction}
        onSubmit={handleSubmit}
        noValidate
      >
        <div className="flex w-full flex-col gap-y-3">
          <Input
            label="Email"
            name="email"
            type="email"
            title="Enter a valid email address."
            autoComplete="email"
            error={fieldErrors.email}
            onChange={() => clearFieldError("email")}
            required
            data-testid="email-input"
          />
          <Input
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            error={fieldErrors.password}
            onChange={() => clearFieldError("password")}
            required
            data-testid="password-input"
          />
        </div>
        <ErrorMessage
          error={message?.state === "error" ? message.error : null}
          context="account"
          data-testid="login-error-message"
        />
        <SubmitButton
          data-testid="sign-in-button"
          className="mt-5 h-11 w-full rounded-pill"
        >
          Sign in
        </SubmitButton>
      </form>

      <span className="mt-5 text-center text-[13px] text-ink-muted">
        Not a member yet?{" "}
        <button
          type="button"
          onClick={() => setCurrentView(LOGIN_VIEW.REGISTER)}
          className="font-medium text-ink underline underline-offset-4 hover:opacity-80"
          data-testid="register-button"
        >
          Join us
        </button>
        .
      </span>
    </div>
  )
}

export default Login
