"use client"

import { initiateOAuthLogin, type OAuthProviderId } from "@lib/data/customer"
import { useParams, useRouter } from "next/navigation"
import { useEffect, useState } from "react"

type OAuthButtonsProps = {
  mode?: "signin" | "signup"
}

const OAUTH_ERROR_LABELS: Record<string, string> = {
  cancelled: "Social sign-in was cancelled. You can try again or use email below.",
  unsupported_provider: "That sign-in provider is not supported.",
  auth_failed:
    "We couldn't complete social sign-in. Please try again or continue with your email and password.",
}

export default function OAuthButtons({ mode = "signin" }: OAuthButtonsProps) {
  const { countryCode } = useParams() as { countryCode?: string }
  const router = useRouter()
  const [pendingProvider, setPendingProvider] =
    useState<OAuthProviderId | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  useEffect(() => {
    if (typeof window === "undefined") return
    const code = new URLSearchParams(window.location.search).get("oauth_error")
    if (code) {
      setStatusMessage(
        OAUTH_ERROR_LABELS[code] ?? OAUTH_ERROR_LABELS.auth_failed
      )
    }
  }, [])

  const actionVerb = mode === "signup" ? "Continue" : "Continue"

  const handleOAuth = async (provider: OAuthProviderId) => {
    setPendingProvider(provider)
    setStatusMessage(null)

    const result = await initiateOAuthLogin(provider, countryCode || "ke")

    if (!result.ok) {
      setStatusMessage(result.error)
      setPendingProvider(null)
      return
    }

    if ("authenticated" in result && result.authenticated) {
      router.refresh()
      return
    }

    if ("location" in result && result.location) {
      window.location.assign(result.location)
    }
  }

  return (
    <div className="w-full space-y-3" data-testid="oauth-buttons">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => handleOAuth("google")}
          disabled={pendingProvider !== null}
          data-testid="oauth-google-button"
          className="inline-flex h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-pill border border-line bg-surface px-3 text-[12.5px] font-medium text-ink transition-colors hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-60 sm:text-[13px]"
        >
          <GoogleIcon />
          <span>
            {pendingProvider === "google"
              ? "Connecting…"
              : `${actionVerb} with Google`}
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleOAuth("apple")}
          disabled={pendingProvider !== null}
          data-testid="oauth-apple-button"
          className="inline-flex h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-pill border border-line bg-ink px-3 text-[12.5px] font-medium text-surface transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 sm:text-[13px]"
        >
          <AppleIcon />
          <span>
            {pendingProvider === "apple"
              ? "Connecting…"
              : `${actionVerb} with Apple`}
          </span>
        </button>
      </div>

      {statusMessage ? (
        <div
          role="status"
          data-testid="oauth-status-message"
          className="rounded-tile border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12px] leading-[17px] text-amber-900"
        >
          {statusMessage}
        </div>
      ) : null}

      <div className="relative flex items-center py-1">
        <div className="h-px flex-1 bg-line" />
        <span className="px-3 text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
          or continue with email
        </span>
        <div className="h-px flex-1 bg-line" />
      </div>
    </div>
  )
}

function GoogleIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  )
}

function AppleIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
    </svg>
  )
}
