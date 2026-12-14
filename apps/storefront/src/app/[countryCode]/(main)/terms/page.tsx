import { Metadata } from "next"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { PolicyPage } from "@modules/policies/templates"

export const dynamic = "force-static"

export const metadata: Metadata = {
  title: "Terms of Service | Luxe & Lace",
  description:
    "Storefront terms governing orders, KES pricing, Kenyan delivery, and hygiene return eligibility.",
}

export default function TermsPage() {
  return (
    <PolicyPage
      title="Terms of Service"
      subtitle="Clear terms for ordering from Luxe & Lace across Kenya."
      currentPath="/terms"
    >
      <section className="space-y-2">
        <h2 className="font-serif text-[22px] font-normal leading-7 text-ink">
          Products, sizing &amp; pricing
        </h2>
        <p>
          All storefront prices are displayed in Kenyan Shillings (KES) unless a
          different active region is selected. Bundle savings, promotional codes,
          and applicable delivery charges are itemized clearly in your bag and at
          checkout prior to payment.
        </p>
        <p>
          Screen lighting and device displays can slightly alter fabric tones.
          Product fit previews and size guides are provided to assist sizing,
          and variations across styles are noted on individual item pages.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-serif text-[22px] font-normal leading-7 text-ink">
          Order confirmation &amp; payment
        </h2>
        <p>
          An order enters packing once payment authorization (M-Pesa STK Push or
          Paystack) is confirmed. If an item becomes unavailable after payment
          due to an inventory discrepancy, we notify you promptly and refund the
          unavailable portion.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-serif text-[22px] font-normal leading-7 text-ink">
          Delivery &amp; collection
        </h2>
        <p>
          Customers are responsible for providing accurate delivery coordinates,
          a reachable phone number, or a valid Pick-Up Mtaani agent selection.
          See our{" "}
          <LocalizedClientLink
            href="/shipping"
            prefetch={false}
            className="font-medium text-ink underline underline-offset-4"
          >
            Shipping &amp; Delivery guide
          </LocalizedClientLink>{" "}
          for cutoff windows and free-delivery thresholds.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-serif text-[22px] font-normal leading-7 text-ink">
          Returns &amp; hygiene standards
        </h2>
        <p>
          Returns and exchanges follow the hygiene and sealed-packaging rules
          set out in our{" "}
          <LocalizedClientLink
            href="/returns"
            prefetch={false}
            className="font-medium text-ink underline underline-offset-4"
          >
            Returns &amp; Exchanges policy
          </LocalizedClientLink>
          .
        </p>
      </section>
    </PolicyPage>
  )
}
