"use client"

import { openCookiePreferences } from "@lib/marketing/consent"

export default function CookiePreferencesTrigger({
  className = "text-left text-[#CFC3B8] transition-colors hover:text-[#F7EFE6]",
}: {
  className?: string
}) {
  return (
    <button
      type="button"
      data-testid="open-cookie-preferences"
      onClick={openCookiePreferences}
      className={className}
    >
      Cookie preferences
    </button>
  )
}
