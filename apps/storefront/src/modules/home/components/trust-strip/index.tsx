import { Lock, ShieldCheck, Sparkles, Truck } from "lucide-react"

const items = [
  {
    Icon: Lock,
    title: "Discreet Packaging",
    subtitle: "Plain unbranded outer parcels",
  },
  {
    Icon: Truck,
    title: "Kenya-Wide Delivery",
    subtitle: "Nairobi riders, Pick-Up Mtaani & Fargo",
  },
  {
    Icon: ShieldCheck,
    title: "M-Pesa & Card Checkout",
    subtitle: "Encrypted Daraja & Paystack payments",
  },
  {
    Icon: Sparkles,
    title: "Hygiene-Sealed Quality",
    subtitle: "Breathable fabrics, sealed before dispatch",
  },
] as const

export default function TrustStrip() {
  return (
    <section
      aria-label="Store guarantees"
      className="border-t border-white/10 bg-[#140E0C] px-4 py-8 text-[#F7EFE6] md:px-10 md:py-10"
      style={{
        contentVisibility: "auto",
        containIntrinsicSize: "auto 200px",
      }}
    >
      <div className="mx-auto grid max-w-[1280px] grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {items.map(({ Icon, title, subtitle }) => (
          <div
            key={title}
            className="flex items-start gap-3.5 rounded-tile border border-white/10 bg-white/[0.03] p-4"
          >
            <div className="flex size-10 shrink-0 items-center justify-center rounded-pill border border-white/15 bg-white/5 text-[#E5C29F]">
              <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-semibold leading-[18px] text-[#F7EFE6]">
                {title}
              </p>
              <p className="mt-0.5 text-[12px] leading-[17px] text-[#B6A79A]">
                {subtitle}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
