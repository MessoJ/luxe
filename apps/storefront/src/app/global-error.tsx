"use client"

import Link from "next/link"
import { useEffect } from "react"

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error("Global storefront boundary caught:", error)
  }, [error])

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#FBF7F2",
          color: "#1C1612",
          fontFamily:
            'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
          padding: "24px",
        }}
      >
        <div
          role="alert"
          style={{
            maxWidth: "440px",
            width: "100%",
            backgroundColor: "#FFFFFF",
            border: "1px solid #E8DFD6",
            borderRadius: "20px",
            padding: "32px 28px",
            textAlign: "center",
            boxShadow: "0 12px 32px -18px rgba(28, 22, 18, 0.16)",
          }}
        >
          <p
            style={{
              margin: "0 0 8px",
              fontSize: "11px",
              fontWeight: 600,
              letterSpacing: "0.16em",
              textTransform: "uppercase",
              color: "#6E6259",
            }}
          >
            Temporary interruption
          </p>
          <h1
            style={{
              margin: "0 0 12px",
              fontFamily: 'Georgia, "Times New Roman", serif',
              fontWeight: 400,
              fontSize: "28px",
              lineHeight: "34px",
            }}
          >
            We couldn&apos;t load this page
          </h1>
          <p
            style={{
              margin: "0 0 16px",
              fontSize: "14px",
              lineHeight: "21px",
              color: "#6E6259",
            }}
          >
            We ran into an unexpected connection issue on our side. Your bag and
            account were not affected.
          </p>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              gap: "12px",
              marginTop: "20px",
            }}
          >
            <button
              type="button"
              onClick={() => reset()}
              style={{
                height: "44px",
                padding: "0 24px",
                borderRadius: "9999px",
                border: "none",
                backgroundColor: "#1C1612",
                color: "#FBF7F2",
                fontSize: "13px",
                fontWeight: 500,
                cursor: "pointer",
              }}
            >
              Try again
            </button>
            <Link
              href="/ke"
              style={{
                display: "inline-flex",
                alignItems: "center",
                height: "44px",
                padding: "0 20px",
                borderRadius: "9999px",
                border: "1px solid #E8DFD6",
                backgroundColor: "#FBF7F2",
                color: "#1C1612",
                fontSize: "13px",
                fontWeight: 500,
                textDecoration: "none",
              }}
            >
              Back to home
            </Link>
          </div>
          {error.digest ? (
            <p
              style={{
                margin: "18px 0 0",
                fontSize: "11px",
                color: "#8D8076",
              }}
            >
              Reference: {error.digest}
            </p>
          ) : null}
        </div>
      </body>
    </html>
  )
}
