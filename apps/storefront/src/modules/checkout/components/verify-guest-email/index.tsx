"use client"

import { useState } from "react"
import { useSearchParams } from "next/navigation"
import { Button } from "@modules/common/components/ui"
import { confirmGuestEmailVerification } from "@lib/data/cart"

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
      className="max-w-sm w-full flex flex-col items-center text-center gap-y-4"
      data-testid="verify-guest-email-page"
    >
      <h1 className="text-large-semi uppercase">Verify your email</h1>
      {state === "ready" && (
        <>
          <p className="text-base-regular text-ui-fg-base">
            Confirm the email address used for this checkout.
          </p>
          <Button variant="primary" onClick={confirm}>
            Confirm email
          </Button>
        </>
      )}
      {state === "confirming" && (
        <p className="text-base-regular text-ui-fg-base">
          Confirming your email...
        </p>
      )}
      {state === "success" && (
        <p className="text-base-regular text-ui-fg-base" role="status">
          Email verified. Return to checkout to apply WELCOME10.
        </p>
      )}
      {state === "error" && (
        <p className="text-base-regular text-ui-fg-base" role="alert">
          This verification link is invalid, expired, or has already been used.
          Request another link from checkout.
        </p>
      )}
    </div>
  )
}

export default VerifyGuestEmail
