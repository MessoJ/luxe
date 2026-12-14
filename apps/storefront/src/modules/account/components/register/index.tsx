"use client"

import { signup } from "@lib/data/customer"
import OAuthButtons from "@modules/account/components/oauth-buttons"
import { LOGIN_VIEW } from "@modules/account/templates/login-template"
import ErrorMessage from "@modules/checkout/components/error-message"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import Input from "@modules/common/components/input"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useActionState } from "react"

type Props = {
  setCurrentView: (view: LOGIN_VIEW) => void
}

const Register = ({ setCurrentView }: Props) => {
  const [message, formAction] = useActionState(signup, null)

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

      <form className="mt-4 flex w-full flex-col" action={formAction}>
        <div className="flex w-full flex-col gap-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="First name"
              name="first_name"
              required
              autoComplete="given-name"
              data-testid="first-name-input"
            />
            <Input
              label="Last name"
              name="last_name"
              required
              autoComplete="family-name"
              data-testid="last-name-input"
            />
          </div>
          <Input
            label="Email"
            name="email"
            required
            type="email"
            autoComplete="email"
            data-testid="email-input"
          />
          <Input
            label="Phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            data-testid="phone-input"
          />
          <Input
            label="Password"
            name="password"
            required
            type="password"
            autoComplete="new-password"
            data-testid="password-input"
          />
        </div>
        <ErrorMessage
          error={message?.state === "error" ? message.error : null}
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
