import { getBaseURL } from "@lib/util/env"
import { Metadata } from "next"
import { Inter } from "next/font/google"
import { NuqsAdapter } from "nuqs/adapters/next/app"
import "styles/globals.css"

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
})

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
}

export default function RootLayout(props: { children: React.ReactNode }) {
  return (
    <html lang="en" data-mode="light" className={inter.variable}>
      <head>
        <link rel="ucp" href="/.well-known/ucp" />
      </head>
      <body className="font-sans">
        <NuqsAdapter>
          <main className="relative">{props.children}</main>
        </NuqsAdapter>
      </body>
    </html>
  )
}
