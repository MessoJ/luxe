"use client"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { ArrowUpRight, MapPin, MessageCircle, Ruler, X } from "lucide-react"
import { usePathname } from "next/navigation"
import { useMemo, useState } from "react"

export type WhatsAppConciergeConfig = {
  enabled: boolean
  phone_e164: string
  default_greeting: string
}

const FALLBACK_CONFIG: WhatsAppConciergeConfig = {
  enabled: true,
  phone_e164: "254700123456",
  default_greeting: "Hi Luxe & Lace, I'd like help choosing a piece.",
}

function buildContextMessage(pathname: string, fallback: string): {
  contextLabel: string
  prefill: string
} {
  if (pathname.includes("/products/")) {
    const slug = pathname.split("/products/")[1]?.split("/")[0] ?? ""
    const readable = slug
      .split("-")
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ")
    return {
      contextLabel: readable ? `Question about ${readable}` : "Product sizing help",
      prefill: readable
        ? `Hi Luxe & Lace, I have a sizing or colour question about "${readable}".`
        : "Hi Luxe & Lace, I have a question about a piece I'm viewing.",
    }
  }

  if (pathname.includes("/cart") || pathname.includes("/checkout")) {
    return {
      contextLabel: "Checkout & M-Pesa assistance",
      prefill:
        "Hi Luxe & Lace, I need quick assistance completing my bag or checkout.",
    }
  }

  if (pathname.includes("/account/orders")) {
    const orderPart = pathname.split("/details/")[1]?.split("/")[0]
    return {
      contextLabel: "Delivery status help",
      prefill: orderPart
        ? `Hi Luxe & Lace, I'd like a delivery update for my order (${orderPart}).`
        : "Hi Luxe & Lace, I'd like help tracking my order.",
    }
  }

  if (pathname.includes("/shipping") || pathname.includes("/returns")) {
    return {
      contextLabel: "Delivery & returns help",
      prefill:
        "Hi Luxe & Lace, I have a quick question about delivery or returns.",
    }
  }

  return {
    contextLabel: "Personal shopping concierge",
    prefill: fallback,
  }
}

function buildWaUrl(phone: string, text: string): string {
  const digits = phone.replace(/[^\d]/g, "") || "254700123456"
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
}

export default function WhatsAppFloatingButton({
  config,
}: {
  config?: WhatsAppConciergeConfig | null
}) {
  const settings = config ?? FALLBACK_CONFIG
  const pathname = usePathname() || "/"
  const [open, setOpen] = useState(false)

  const context = useMemo(
    () => buildContextMessage(pathname, settings.default_greeting),
    [pathname, settings.default_greeting]
  )

  if (!settings.enabled) {
    return null
  }

  const directUrl = buildWaUrl(settings.phone_e164, context.prefill)
  const fitUrl = buildWaUrl(
    settings.phone_e164,
    "Hi Luxe & Lace, could you help me pick the best size for my measurements?"
  )

  return (
    <div
      className="fixed bottom-[calc(var(--dock-height)+var(--safe-bottom)+14px)] right-4 z-40 flex flex-col items-end gap-2.5 md:bottom-6 md:right-6"
      data-testid="whatsapp-concierge-widget"
    >
      {open ? (
        <div
          role="dialog"
          aria-label="WhatsApp customer concierge"
          data-testid="whatsapp-popover"
          className="w-[min(320px,calc(100vw-32px))] overflow-hidden rounded-card border border-white/12 bg-[#140E0C] text-[#F7EFE6] shadow-2xl"
        >
          <div className="flex items-start justify-between gap-3 border-b border-white/10 px-4 py-3.5">
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-block size-2 rounded-full bg-emerald-400" />
                <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#E5C29F]">
                  Luxe Concierge
                </p>
              </div>
              <p className="mt-0.5 text-[14px] font-medium text-[#F7EFE6]">
                Chat discreetly on WhatsApp
              </p>
              <p className="text-[11px] text-[#B6A79A]">
                Nairobi team · Fast size &amp; order help
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close WhatsApp concierge"
              className="flex size-8 items-center justify-center rounded-pill border border-white/15 bg-white/5 text-[#D8CBC0] hover:bg-white/15"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-3 p-4">
            <div className="rounded-tile border border-white/10 bg-white/[0.04] p-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#E5C29F]">
                {context.contextLabel}
              </p>
              <p className="mt-1 text-[12px] leading-[17px] text-[#D8CBC0]">
                &ldquo;{context.prefill}&rdquo;
              </p>
            </div>

            <a
              href={directUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="whatsapp-direct-link"
              className="flex h-11 w-full items-center justify-center gap-2 rounded-pill bg-[#25D366] px-4 text-[13px] font-semibold text-[#0B1F13] transition-opacity hover:opacity-95"
            >
              <WhatsAppIcon size={17} />
              <span>Start WhatsApp chat</span>
              <ArrowUpRight size={15} aria-hidden="true" />
            </a>

            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <a
                href={fitUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-1.5 rounded-pill border border-white/15 bg-white/[0.04] px-3 py-2 text-[11px] font-medium text-[#EFE5DA] transition-colors hover:bg-white/10"
              >
                <Ruler size={13} className="text-[#E5C29F]" aria-hidden="true" />
                <span>Size &amp; fit</span>
              </a>
              <LocalizedClientLink
                href="/account/orders"
                onClick={() => setOpen(false)}
                className="flex items-center justify-center gap-1.5 rounded-pill border border-white/15 bg-white/[0.04] px-3 py-2 text-[11px] font-medium text-[#EFE5DA] transition-colors hover:bg-white/10"
              >
                <MapPin size={13} className="text-[#E5C29F]" aria-hidden="true" />
                <span>Track parcel</span>
              </LocalizedClientLink>
            </div>
          </div>
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? "Close WhatsApp help" : "Chat with Luxe & Lace on WhatsApp"}
        data-testid="whatsapp-fab-button"
        className="group flex h-12 items-center gap-2.5 rounded-pill border border-[#25D366]/40 bg-[#140E0C] px-3.5 text-[#F7EFE6] shadow-xl transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25D366]"
      >
        <span className="flex size-7 items-center justify-center rounded-full bg-[#25D366] text-[#0B1F13]">
          {open ? (
            <MessageCircle size={16} aria-hidden="true" />
          ) : (
            <WhatsAppIcon size={16} />
          )}
        </span>
        <span className="hidden pr-1 text-[13px] font-medium sm:inline">
          WhatsApp
        </span>
      </button>
    </div>
  )
}

function WhatsAppIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.49 0 .14 5.34.14 11.91c0 2.1.55 4.15 1.59 5.96L0 24l6.33-1.66a11.86 11.86 0 0 0 5.73 1.46h.01c6.57 0 11.92-5.34 11.92-11.91 0-3.18-1.24-6.17-3.47-8.41zm-8.46 18.3h-.01a9.87 9.87 0 0 1-5.04-1.38l-.36-.21-3.75.98 1-3.66-.24-.38a9.87 9.87 0 0 1-1.51-5.22c0-5.46 4.45-9.91 9.92-9.91 2.65 0 5.14 1.03 7.01 2.91a9.84 9.84 0 0 1 2.9 7c0 5.47-4.45 9.87-9.92 9.87zm5.44-7.43c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.87 1.22 3.07.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.42-.07-.12-.27-.2-.57-.35z" />
    </svg>
  )
}
