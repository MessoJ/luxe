import { Metadata } from "next"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { PolicyPage } from "@modules/policies/templates"
import {
  Clock,
  Mail,
  MapPin,
  PackageSearch,
  Phone,
  RotateCcw,
  ShieldCheck,
} from "lucide-react"

export const dynamic = "force-static"

export const metadata: Metadata = {
  title: "Customer Support | Luxe & Lace",
  description:
    "Get help with order tracking, discreet delivery updates, sizing questions, and returns.",
}

export default function ContactPage() {
  return (
    <PolicyPage
      title="Customer Care & Contact"
      subtitle="Need help with sizing, an active delivery, or a return? Reach our Nairobi team directly or jump to the quickest path below."
      currentPath="/contact"
    >
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <a
          href="mailto:care@luxeandlace.co.ke"
          className="group rounded-tile border border-line bg-canvas p-4 transition-colors hover:border-ink/40"
        >
          <Mail size={18} className="text-ink" aria-hidden="true" />
          <p className="mt-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Email support
          </p>
          <p className="mt-1 text-[14px] font-semibold text-ink group-hover:underline">
            care@luxeandlace.co.ke
          </p>
          <p className="mt-1 text-[12px] text-ink-muted">
            Order &amp; sizing replies within 1 business day
          </p>
        </a>

        <a
          href="tel:+254700123456"
          className="group rounded-tile border border-line bg-canvas p-4 transition-colors hover:border-ink/40"
        >
          <Phone size={18} className="text-ink" aria-hidden="true" />
          <p className="mt-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Phone &amp; WhatsApp
          </p>
          <p className="mt-1 text-[14px] font-semibold tabular-nums text-ink group-hover:underline">
            +254 700 123 456
          </p>
          <p className="mt-1 text-[12px] text-ink-muted">
            Discreet Nairobi &amp; countrywide concierge
          </p>
        </a>

        <div className="rounded-tile border border-line bg-canvas p-4">
          <MapPin size={18} className="text-ink" aria-hidden="true" />
          <p className="mt-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Dispatch desk
          </p>
          <p className="mt-1 text-[14px] font-semibold text-ink">
            Westlands Commercial Centre
          </p>
          <p className="mt-1 text-[12px] text-ink-muted">
            Ring Road Westlands, Nairobi, Kenya (online dispatch &amp; parcel
            coordination)
          </p>
        </div>
      </section>

      <section className="flex flex-col justify-between gap-4 rounded-tile border border-line bg-canvas p-5 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-ink">
            <Clock size={14} aria-hidden="true" />
            <span>Support hours</span>
          </div>
          <p className="text-[14px] text-ink">
            Monday – Saturday, 08:30 – 18:00 EAT (East Africa Time)
          </p>
          <p className="text-[13px] text-ink-muted">
            For existing orders, open your order page so your reference number is
            attached automatically.
          </p>
        </div>
        <LocalizedClientLink
          href="/account/orders"
          prefetch={false}
          className="inline-flex h-11 shrink-0 items-center justify-center rounded-pill bg-ink px-5 text-[13px] font-medium text-surface transition-opacity hover:opacity-90"
        >
          Manage my orders
        </LocalizedClientLink>
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <LocalizedClientLink
          href="/shipping"
          prefetch={false}
          className="group rounded-tile border border-line bg-canvas p-4 transition-colors hover:border-ink/40"
        >
          <PackageSearch size={18} className="text-ink" aria-hidden="true" />
          <h2 className="mt-2.5 text-[14px] font-semibold text-ink group-hover:underline">
            Delivery &amp; cutoffs
          </h2>
          <p className="mt-1 text-[13px] leading-[19px] text-ink-muted">
            Check Greater Nairobi rider timing, Pick-Up Mtaani turnaround, and
            free-delivery rules.
          </p>
        </LocalizedClientLink>

        <LocalizedClientLink
          href="/returns"
          prefetch={false}
          className="group rounded-tile border border-line bg-canvas p-4 transition-colors hover:border-ink/40"
        >
          <RotateCcw size={18} className="text-ink" aria-hidden="true" />
          <h2 className="mt-2.5 text-[14px] font-semibold text-ink group-hover:underline">
            Returns &amp; size swaps
          </h2>
          <p className="mt-1 text-[13px] leading-[19px] text-ink-muted">
            Review hygiene seal rules and how M-Pesa or card refunds are
            processed.
          </p>
        </LocalizedClientLink>

        <LocalizedClientLink
          href="/privacy"
          prefetch={false}
          className="group rounded-tile border border-line bg-canvas p-4 transition-colors hover:border-ink/40"
        >
          <ShieldCheck size={18} className="text-ink" aria-hidden="true" />
          <h2 className="mt-2.5 text-[14px] font-semibold text-ink group-hover:underline">
            Privacy &amp; cookies
          </h2>
          <p className="mt-1 text-[13px] leading-[19px] text-ink-muted">
            Manage consent preferences and review how discreet parcel handling
            works.
          </p>
        </LocalizedClientLink>
      </section>

      <section className="space-y-2 border-t border-line pt-5">
        <h2 className="font-serif text-[20px] font-normal leading-7 text-ink">
          Fit &amp; catalog help
        </h2>
        <p>
          Not sure about band/cup sizing or garment stretch before checking out?
          Use each product&apos;s interactive{" "}
          <strong className="font-medium text-ink">Size Guide</strong> and{" "}
          <strong className="font-medium text-ink">360° Fit Preview</strong> on
          any{" "}
          <LocalizedClientLink
            href="/store"
            prefetch={false}
            className="font-medium text-ink underline underline-offset-4"
          >
            store item page
          </LocalizedClientLink>
          .
        </p>
      </section>
    </PolicyPage>
  )
}
