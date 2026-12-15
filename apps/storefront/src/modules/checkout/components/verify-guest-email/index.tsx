"use client"

import { useState } from "react"
import { useSearchParams } from "next/navigation"
import { Button } from "@modules/common/components/ui"
import { confirmGuestEmailVerification } from "@lib/data/cart"
import ErrorMessage from "@modules/checkout/components/error-message"

type VerificationState = "ready" | "confirming" | "success" | "error"

const VerifyGuestEmail = () => {
  const searchParams = useSearchParams()
  const cartId = searchParams.get("cart_id")
  const token = searchParams.get("token")
  const [state, setState] = useState<VerificationState>("ready")

  const confirm = async () => {
    if (!cartId || !token) {
      setState("error")
      return
    }

    setState("confirming")
    const result = await confirmGuestEmailVerification(cartId, token)
    setState(result.verified ? "success" : "error")
  }

  return (
    <div
      className="flex w-full max-w-sm flex-col items-center gap-y-4 rounded-card border border-line bg-surface p-6 text-center"
      data-testid="verify-guest-email-page"
    >
      <h1 className="font-serif text-[24px] font-normal leading-8 text-ink">
        Verify your email
      </h1>
      {state === "ready" && (
        <>
          <p className="text-[14px] leading-5 text-ink-muted">
            Confirm the email address used for this checkout.
          </p>
          <Button variant="primary" onClick={confirm}>
            Confirm email
          </Button>
        </>
      )}
      {state === "confirming" && (
        <p className="text-[14px] leading-5 text-ink-muted">
          Confirming your email...
        </p>
      )}
      {state === "success" && (
        <p className="text-[14px] leading-5 text-success" role="status">
          Email verified. Return to checkout to apply WELCOME10.
        </p>
      )}
      {state === "error" && (
        <ErrorMessage
          context="account"
          showSupportLink
          className="text-left"
          error="This verification link is invalid, expired, or has already been used. Request a fresh link from checkout."
        />
      )}
    </div>
  )
}

export default VerifyGuestEmail
