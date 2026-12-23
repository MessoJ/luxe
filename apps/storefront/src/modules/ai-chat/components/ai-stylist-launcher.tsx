"use client"

import dynamic from "next/dynamic"
import { useState } from "react"
import type { AiBagItem } from "@lib/data/ai-chat"
import { LuxeAiStaticLogoMark } from "./luxe-ai-static-mark"
import type { AiCustomerDefaults } from "./ai-stylist-drawer"

const LazyAiStylistDrawer = dynamic(
  () => import("./ai-stylist-drawer"),
  { ssr: false }
)

const preloadDrawer = () => {
  void import("./ai-stylist-drawer")
}

export default function AiStylistLauncher({
  initialBagCount = 0,
  initialBagSubtotalKes = 0,
  initialBagItems = [],
  initialCustomer,
}: {
  initialBagCount?: number
  initialBagSubtotalKes?: number
  initialBagItems?: AiBagItem[]
  initialCustomer?: AiCustomerDefaults
}) {
  const [activated, setActivated] = useState(false)

  if (activated) {
    return (
      <LazyAiStylistDrawer
        initialBagCount={initialBagCount}
        initialBagSubtotalKes={initialBagSubtotalKes}
        initialBagItems={initialBagItems}
        initialCustomer={initialCustomer}
        initialOpen
      />
    )
  }

  return (
    <button
      type="button"
      onClick={() => setActivated(true)}
      onPointerEnter={preloadDrawer}
      onFocus={preloadDrawer}
      aria-label="Open Luxe AI shopping stylist"
      data-testid="ai-stylist-fab"
      className="fixed bottom-[calc(var(--dock-height)+var(--safe-bottom)+72px)] right-4 z-40 flex h-12 items-center gap-2 rounded-pill border border-[#E5C29F]/40 bg-[#140E0C] px-3.5 text-[#F7EFE6] shadow-xl transition-transform duration-150 hover:scale-[1.03] active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C29F] md:bottom-6 md:right-[156px]"
    >
      <span className="flex size-7 items-center justify-center rounded-full bg-[#E5C29F] text-[#140E0C]">
        <LuxeAiStaticLogoMark size={18} />
      </span>
      <span className="text-[12.5px] font-medium whitespace-nowrap">
        Luxe AI
      </span>
      {initialBagCount > 0 ? (
        <span className="flex min-w-[20px] items-center justify-center rounded-pill bg-[#E5C29F] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-[#140E0C]">
          {initialBagCount}
        </span>
      ) : null}
    </button>
  )
}
