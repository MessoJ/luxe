import { Metadata } from "next"

import CookiePreferencesTrigger from "@modules/marketing/components/cookie-preferences-trigger"
import { PolicyPage } from "@modules/policies/templates"

export const dynamic = "force-static"

export const metadata: Metadata = {
  title: "Privacy Policy | Luxe & Lace",
  description:
    "How Luxe & Lace protects your order privacy, discreet delivery details, payments, and cookie preferences.",
}

export default function PrivacyPage() {
  return (
    <PolicyPage
      title="Privacy Policy"
      subtitle="Built around discreet-by-default shopping—minimal data collection, explicit tracking consent, and zero packaging exposure."
      currentPath="/privacy"
    >
      <section className="space-y-2">
        <h2 className="font-serif text-[22px] font-normal leading-7 text-ink">
          Information we collect
        </h2>
        <p>
          When you browse or place an order, we collect only what is needed to
          fulfill your purchase and remember your preferences: your name, email
          address, delivery phone number, Kenyan delivery address or Pick-Up
          Mtaani agent choice, and saved bag or wishlist selections.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-serif text-[22px] font-normal leading-7 text-ink">
          Discreet delivery &amp; billing
        </h2>
        <p>
          We never print product categories, lingerie descriptions, or promo
          slogans on parcel exteriors or delivery manifests shared beyond our
          fulfillment and courier partners. Couriers receive only the recipient
          name, contact phone number, and drop-off location required to complete
          handover.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-serif text-[22px] font-normal leading-7 text-ink">
          Payments
        </h2>
        <p>
          Payments are processed through secure M-Pesa STK Push and Paystack
          gateways. Luxe &amp; Lace never sees or stores your M-Pesa PIN or full
          payment card credentials.
        </p>
      </section>

      <section className="rounded-tile border border-line bg-canvas p-5 space-y-3">
        <h2 className="font-serif text-[22px] font-normal leading-7 text-ink">
          Cookies &amp; consent
        </h2>
        <p>
          Essential session cookies keep your bag, region, and account signed
          in. Optional analytics or marketing measurement scripts never load
          until you actively grant consent. You can review or withdraw consent
          at any time below.
        </p>
        <div className="pt-1">
          <CookiePreferencesTrigger className="inline-flex h-10 items-center justify-center rounded-pill border border-line bg-surface px-4 text-[13px] font-medium text-ink transition-colors hover:bg-elevated" />
        </div>
      </section>
    </PolicyPage>
  )
}
