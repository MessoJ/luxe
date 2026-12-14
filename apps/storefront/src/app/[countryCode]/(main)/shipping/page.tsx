import { Metadata } from "next"

import { getStoreShippingPolicy } from "@lib/data/shipping-policy"
import { getStorePolicies } from "@lib/data/store-policies"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { PolicyPage, ShippingSummary } from "@modules/policies/templates"
import { PackageCheck, ShieldCheck, Truck } from "lucide-react"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Shipping & Discreet Delivery | Luxe & Lace",
  description:
    "Kenya delivery methods, free standard delivery thresholds, dispatch cutoffs, and discreet packaging.",
}

export default async function ShippingPage(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params
  const [{ current, currencyCode }, shippingPolicy] = await Promise.all([
    getStorePolicies(countryCode),
    getStoreShippingPolicy().catch(() => null),
  ])

  const threshold = shippingPolicy?.free_standard_delivery_threshold_kes ?? 5000
  const formattedThreshold = `KES ${threshold.toLocaleString("en-KE")}`

  return (
    <PolicyPage
      title="Shipping & Delivery"
      subtitle="Fast, discreet Kenya-wide delivery via vetted couriers and Pick-Up Mtaani agents."
      currentPath="/shipping"
    >
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-tile border border-line bg-canvas p-4">
          <Truck size={18} className="text-ink" aria-hidden="true" />
          <h2 className="mt-2.5 text-[14px] font-semibold text-ink">
            Free over {formattedThreshold}
          </h2>
          <p className="mt-1 text-[13px] leading-[19px] text-ink-muted">
            Orders reaching {formattedThreshold} qualify for complimentary
            standard Kenya delivery at checkout.
          </p>
        </div>
        <div className="rounded-tile border border-line bg-canvas p-4">
          <PackageCheck size={18} className="text-ink" aria-hidden="true" />
          <h2 className="mt-2.5 text-[14px] font-semibold text-ink">
            Discreet outer parcels
          </h2>
          <p className="mt-1 text-[13px] leading-[19px] text-ink-muted">
            Every parcel ships in unmarked opaque or kraft packaging with no
            product names or brand graphics visible outside.
          </p>
        </div>
        <div className="rounded-tile border border-line bg-canvas p-4">
          <ShieldCheck size={18} className="text-ink" aria-hidden="true" />
          <h2 className="mt-2.5 text-[14px] font-semibold text-ink">
            Live order updates
          </h2>
          <p className="mt-1 text-[13px] leading-[19px] text-ink-muted">
            Follow packing, courier handoff, and rider arrival updates anytime in{" "}
            <LocalizedClientLink
              href="/account/orders"
              prefetch={false}
              className="font-medium text-ink underline underline-offset-4"
            >
              Account Orders
            </LocalizedClientLink>
            .
          </p>
        </div>
      </section>

      {shippingPolicy?.methods?.length ? (
        <section className="space-y-3">
          <h2 className="font-serif text-[22px] font-normal leading-7 text-ink">
            Delivery methods ({countryCode.toUpperCase()})
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {shippingPolicy.methods.map((method) => (
              <div
                key={method.code}
                className="flex flex-col justify-between gap-2 rounded-tile border border-line bg-canvas p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-[14px] font-semibold text-ink">
                    {method.name}
                  </h3>
                  {method.free_shipping_eligible ? (
                    <span className="shrink-0 rounded-pill border border-line bg-surface px-2.5 py-0.5 text-[11px] font-medium text-ink">
                      Free delivery eligible
                    </span>
                  ) : null}
                </div>
                <p className="text-[13px] text-ink-muted">
                  Estimated transit:{" "}
                  <strong className="font-medium text-ink">
                    {method.delivery_estimate}
                  </strong>
                </p>
                <p className="text-[12px] text-ink-muted">
                  Dispatch cutoff: {method.cutoff}
                </p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {current ? (
        <section className="space-y-3">
          <h2 className="font-serif text-[22px] font-normal leading-7 text-ink">
            Regional baseline
          </h2>
          <ShippingSummary policies={current} currencyCode={currencyCode} />
        </section>
      ) : null}

      <section className="space-y-2 border-t border-line pt-5">
        <h2 className="font-serif text-[20px] font-normal leading-7 text-ink">
          Before dispatch
        </h2>
        <p>
          Please ensure your Kenyan mobile number and estate or Pick-Up Mtaani
          branch details are accurate at checkout so the rider or parcel agent
          can notify you promptly upon arrival. Exact shipping fees calculate
          automatically by delivery zone before you confirm payment.
        </p>
      </section>
    </PolicyPage>
  )
}
