import { Metadata } from "next"

import { getStorePolicies } from "@lib/data/store-policies"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { PolicyPage } from "@modules/policies/templates"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Returns & Exchanges | Luxe & Lace",
  description:
    "How returns, size exchanges, intimate hygiene seals, and M-Pesa or card refunds work at Luxe & Lace.",
}

export default async function ReturnsPage(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params
  const { current } = await getStorePolicies(countryCode)

  return (
    <PolicyPage
      title="Returns & Exchanges"
      subtitle="Clear, hygienic return standards so every garment reaches customers unworn and factory-sealed."
      currentPath="/returns"
    >
      <section className="space-y-2">
        <h2 className="font-serif text-[22px] font-normal leading-7 text-ink">
          Eligibility &amp; return window
        </h2>
        <p>
          {current
            ? `Unworn items in original condition may be returned or exchanged within ${current.returnWindowDays} days of delivery.`
            : "Unworn items in original packaging with all tags and hygiene seals intact may be submitted for return or size exchange promptly after delivery."}
        </p>
        {current ? (
          <p>
            {current.freeReturns
              ? "Return shipping is covered for approved returns."
              : "Return courier fees are deducted or covered by the customer unless an item arrived damaged or incorrect."}
          </p>
        ) : null}
      </section>

      <section className="rounded-tile border border-line bg-canvas p-5 space-y-2">
        <h2 className="text-[14px] font-semibold uppercase tracking-[0.08em] text-ink">
          Intimate hygiene guarantee
        </h2>
        <p>
          For customer health and safety, panties, thongs, g-strings, opened
          body-tape kits, and period care packages cannot be returned or
          exchanged once original hygiene liners or tamper seals are opened or
          removed, unless the item arrived defective or incorrect.
        </p>
        <p>
          Bras, loungewear, and satin pajama sets remain eligible when unworn,
          unwashed, scent-free, and complete with tags and packaging.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-serif text-[22px] font-normal leading-7 text-ink">
          How to start a return
        </h2>
        <ol className="list-decimal space-y-2 pl-5">
          <li>
            Sign in and open{" "}
            <LocalizedClientLink
              href="/account/orders"
              prefetch={false}
              className="font-medium text-ink underline underline-offset-4"
            >
              Account Orders
            </LocalizedClientLink>
            .
          </li>
          <li>
            Select your delivered order and choose the item and reason (size
            exchange or refund).
          </li>
          <li>
            Keep the garment inside its inner pouch and discreet outer wrap for
            courier collection or drop-off.
          </li>
        </ol>
      </section>

      <section className="space-y-2 border-t border-line pt-5">
        <h2 className="font-serif text-[22px] font-normal leading-7 text-ink">
          Refunds
        </h2>
        <p>
          Once returned pieces pass hygiene inspection, refunds are issued back
          to your original M-Pesa number or Paystack card payment method. Size
          exchanges ship out once the returned piece is verified.
        </p>
      </section>
    </PolicyPage>
  )
}
