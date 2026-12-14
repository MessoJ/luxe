import BrandLogo from "@modules/common/components/brand-logo"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { ArrowLeft, ShieldCheck } from "lucide-react"

export default function CheckoutLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="relative min-h-dvh w-full bg-canvas">
      <header className="sticky top-0 z-30 h-16 border-b border-line bg-surface/95 backdrop-blur-sm">
        <nav className="content-container flex h-full items-center justify-between gap-4">
          <LocalizedClientLink
            href="/cart"
            className="flex flex-1 basis-0 items-center gap-x-2 text-[13px] font-semibold leading-[18px] text-ink-muted transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            data-testid="back-to-cart-link"
          >
            <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
            <span className="hidden small:inline">Back to shopping cart</span>
            <span className="inline small:hidden">Back</span>
          </LocalizedClientLink>
          <LocalizedClientLink
            href="/"
            aria-label="Luxe & Lace home"
            className="flex items-center justify-center py-1 transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            data-testid="store-link"
          >
            <BrandLogo
              variant="horizontal"
              tone="dark"
              priority
              className="h-5 w-auto sm:h-[22px]"
            />
          </LocalizedClientLink>
          <div className="flex flex-1 basis-0 items-center justify-end gap-1.5 text-[12px] leading-4 text-ink-muted">
            <ShieldCheck size={16} strokeWidth={1.75} aria-hidden="true" />
            <span className="hidden small:inline">Discreet &amp; encrypted</span>
          </div>
        </nav>
      </header>
      <main className="relative pb-12" data-testid="checkout-container">
        {children}
      </main>
    </div>
  )
}
