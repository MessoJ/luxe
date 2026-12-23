import { getBaseURL } from "@lib/util/env"
import type { Metadata, Viewport } from "next"
import { Fraunces, Inter } from "next/font/google"
import { NuqsAdapter } from "nuqs/adapters/next/app"
import "styles/globals.css"

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
})
const fraunces = Fraunces({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-fraunces",
})

const SITE_TITLE = "Luxe & Lace — Elevated Intimates & Essentials"
const SITE_DESCRIPTION =
  "Seamless comfort, scalloped lace & satin sleepwear designed for everyday confidence. Discreet delivery across Kenya with M-Pesa & card checkout."

export const viewport: Viewport = {
  themeColor: "#120D0B",
}

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
  title: {
    default: SITE_TITLE,
    template: "%s | Luxe & Lace",
  },
  description: SITE_DESCRIPTION,
  applicationName: "Luxe & Lace",
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/icon.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [{ url: "/icon.png", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    locale: "en_KE",
    siteName: "Luxe & Lace",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: "/opengraph-image.jpg",
        width: 1200,
        height: 630,
        type: "image/jpeg",
        alt: "Luxe & Lace — Elevated Intimates & Essentials",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ["/twitter-image.jpg"],
  },
}

export default function RootLayout(props: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-mode="light"
      className={`${inter.variable} ${fraunces.variable}`}
    >
      <head>
        <link rel="ucp" href="/.well-known/ucp" />
        <script
          dangerouslySetInnerHTML={{
            __html:
              "window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',wait_for_update:500});",
          }}
        />
      </head>
      <body className="font-sans">
        <NuqsAdapter>
          <main className="relative">{props.children}</main>
        </NuqsAdapter>
      </body>
    </html>
  )
}
