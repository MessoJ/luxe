import { Metadata } from "next"
import { Suspense } from "react"
import VerifyGuestEmail from "@modules/checkout/components/verify-guest-email"

export const metadata: Metadata = {
  title: "Verify your email",
  description: "Verify the email address on your Luxe & Lace checkout.",
}

export default function VerifyGuestEmailPage() {
  return (
    <div className="w-full flex justify-center px-8 py-12">
      <Suspense fallback={<p>Loading verification...</p>}>
        <VerifyGuestEmail />
      </Suspense>
    </div>
  )
}
