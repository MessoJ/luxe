import { Metadata } from "next"

import type { AiBagItem } from "@lib/data/ai-chat"
import { listCartOptions, retrieveCart } from "@lib/data/cart"
import { getPublicMarketingConfig } from "@lib/data/content-blocks"
import { getStorefrontSettings } from "@lib/data/storefront-settings"
import { retrieveCustomer } from "@lib/data/customer"
import { getBaseURL } from "@lib/util/env"
import { StoreCartShippingOption } from "@medusajs/types"
import CartMismatchBanner from "@modules/layout/components/cart-mismatch-banner"
import Footer from "@modules/layout/templates/footer"
import Nav from "@modules/layout/templates/nav"
import CookieConsentManager from "@modules/marketing/components/cookie-consent-manager"
import AiStylistLauncher from "@modules/ai-chat/components/ai-stylist-launcher"
import WhatsAppFloatingButton from "@modules/layout/components/whatsapp-floating-button"
import FreeShippingPriceNudge from "@modules/shipping/components/free-shipping-price-nudge"

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
}

export default async function PageLayout(props: { children: React.ReactNode }) {
  const [customer, cart, marketingConfig, storefrontSettings] = await Promise.all([
    retrieveCustomer(),
    retrieveCart(),
    getPublicMarketingConfig(),
    getStorefrontSettings().catch(() => null),
  ])
  let shippingOptions: StoreCartShippingOption[] = []

  if (cart) {
    const { shipping_options } = await listCartOptions()

    shippingOptions = shipping_options
  }

  return (
    <>
      <Nav />
      {customer && cart && (
        <CartMismatchBanner customer={customer} cart={cart} />
      )}

      {cart && (
        <FreeShippingPriceNudge
          variant="popup"
          cart={cart}
          shippingOptions={shippingOptions}
        />
      )}
      <div className="dock-content">{props.children}</div>
      <AiStylistLauncher
        initialBagCount={
          cart?.items?.reduce((sum, item) => sum + item.quantity, 0) ?? 0
        }
        initialBagSubtotalKes={cart?.item_subtotal ?? cart?.total ?? 0}
        initialBagItems={
          (cart?.items ?? []).map((item): AiBagItem => ({
            id: item.id,
            title: item.product_title || item.title,
            variant_title: item.variant_title ?? item.variant?.title ?? null,
            thumbnail: item.thumbnail ?? item.product?.thumbnail ?? null,
            quantity: item.quantity,
            unit_price: item.unit_price ?? 0,
            total: item.total ?? (item.unit_price ?? 0) * item.quantity,
          }))
        }
        initialCustomer={{
          first_name:
            cart?.shipping_address?.first_name ?? customer?.first_name ?? "",
          last_name:
            cart?.shipping_address?.last_name ?? customer?.last_name ?? "",
          email: cart?.email ?? customer?.email ?? "",
          phone: cart?.shipping_address?.phone ?? customer?.phone ?? "",
          address_1: cart?.shipping_address?.address_1 ?? "",
          city: cart?.shipping_address?.city ?? "Nairobi",
        }}
      />
      <WhatsAppFloatingButton config={storefrontSettings?.whatsapp_concierge} />
      <Footer />
      <CookieConsentManager
        marketingConfig={marketingConfig}
        cartId={cart?.id}
      />
    </>
  )
}
