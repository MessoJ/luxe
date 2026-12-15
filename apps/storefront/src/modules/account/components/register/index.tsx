"use client"

import { signup } from "@lib/data/customer"
import {
  validateEmail,
  validateKenyaPhone,
  validatePassword,
  validateRequired,
} from "@lib/util/form-validation"
import OAuthButtons from "@modules/account/components/oauth-buttons"
import { LOGIN_VIEW } from "@modules/account/templates/login-template"
import ErrorMessage from "@modules/checkout/components/error-message"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import Input from "@modules/common/components/input"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useActionState, useState } from "react"

type Props = {
  setCurrentView: (view: LOGIN_VIEW) => void
}

const Register = ({ setCurrentView }: Props) => {
  const [message, formAction] = useActionState(signup, null)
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
    const firstName = String(formData.get("first_name") ?? "")
    const lastName = String(formData.get("last_name") ?? "")
    const email = String(formData.get("email") ?? "")
    const phone = String(formData.get("phone") ?? "")
    const password = String(formData.get("password") ?? "")

    const errors: Record<string, string> = {}
    const firstErr = validateRequired(firstName, "your first name")
    if (firstErr) errors.first_name = firstErr
    const lastErr = validateRequired(lastName, "your last name")
    if (lastErr) errors.last_name = lastErr
    const emailErr = validateEmail(email)
    if (emailErr) errors.email = emailErr
    const phoneErr = validateKenyaPhone(phone, { required: false })
    if (phoneErr) errors.phone = phoneErr
    const passwordErr = validatePassword(password, { isSignup: true })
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
      data-testid="register-page"
    >
      <h1 className="text-center font-serif text-[26px] font-normal leading-8 text-ink">
        Create your account
      </h1>
      <p className="mt-2 mb-6 text-center text-[14px] leading-[20px] text-ink-muted">
        Save delivery details, track discreet Kenya-wide orders, and check out
        faster.
      </p>

      {message?.state === "verification_required" && (
        <div
          className="mb-5 w-full rounded-tile border border-line bg-canvas p-4 text-center text-[13px] leading-[19px] text-ink"
          data-testid="register-verification-message"
        >
          We sent a verification link to <strong>{message.email}</strong>.
          Please check your inbox to verify your email, then sign in.
        </div>
      )}

      <OAuthButtons mode="signup" />

      <form
        className="mt-4 flex w-full flex-col"
        action={formAction}
        onSubmit={handleSubmit}
        noValidate
      >
        <div className="flex w-full flex-col gap-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="First name"
              name="first_name"
              required
              autoComplete="given-name"
              error={fieldErrors.first_name}
              onChange={() => clearFieldError("first_name")}
              data-testid="first-name-input"
            />
            <Input
              label="Last name"
              name="last_name"
              required
              autoComplete="family-name"
              error={fieldErrors.last_name}
              onChange={() => clearFieldError("last_name")}
              data-testid="last-name-input"
            />
          </div>
          <Input
            label="Email"
            name="email"
            required
            type="email"
            autoComplete="email"
            error={fieldErrors.email}
            onChange={() => clearFieldError("email")}
            data-testid="email-input"
          />
          <Input
            label="Phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            error={fieldErrors.phone}
            hint="Optional — e.g. 0712 345 678"
            onChange={() => clearFieldError("phone")}
            data-testid="phone-input"
          />
          <Input
            label="Password"
            name="password"
            required
            type="password"
            autoComplete="new-password"
            error={fieldErrors.password}
            hint="Use at least 8 characters"
            onChange={() => clearFieldError("password")}
            data-testid="password-input"
          />
        </div>
        <ErrorMessage
          error={message?.state === "error" ? message.error : null}
          context="account"
          data-testid="register-error"
        />
        <span className="mt-4 text-center text-[12px] leading-[18px] text-ink-muted">
          By creating an account, you agree to Luxe &amp; Lace&apos;s{" "}
          <LocalizedClientLink
            href="/privacy"
            prefetch={false}
            className="font-medium text-ink underline underline-offset-4"
          >
            Privacy Policy
          </LocalizedClientLink>{" "}
          and{" "}
          <LocalizedClientLink
            href="/terms"
            prefetch={false}
            className="font-medium text-ink underline underline-offset-4"
          >
            Terms of Service
          </LocalizedClientLink>
          .
        </span>
        <SubmitButton
          className="mt-5 h-11 w-full rounded-pill"
          data-testid="register-button"
        >
          Join
        </SubmitButton>
      </form>

      <span className="mt-5 text-center text-[13px] text-ink-muted">
        Already a member?{" "}
        <button
          type="button"
          onClick={() => setCurrentView(LOGIN_VIEW.SIGN_IN)}
          className="font-medium text-ink underline underline-offset-4 hover:opacity-80"
        >
          Sign in
        </button>
        .
      </span>
    </div>
  )
}

export default Register
