"use client"

import type { OrderShipment } from "@lib/data/orders"
import type { HttpTypes } from "@medusajs/types"
import { Check, ExternalLink, MapPin, PackageCheck, ShieldCheck, Truck } from "lucide-react"
import { useState } from "react"

const TRACKING_STAGES = [
  {
    key: "accepted",
    label: "Accepted",
    shortLabel: "Order accepted",
    description: "Order verified and queued at Westlands Dispatch Hub.",
  },
  {
    key: "packing",
    label: "Packing",
    shortLabel: "Discreet packing",
    description: "Wrapped in plain unmarked opaque parcel with hygiene seal check.",
  },
  {
    key: "dispatched",
    label: "Dispatched",
    shortLabel: "Dispatched",
    description: "Handed over to courier / Pick-Up Mtaani dispatch desk.",
  },
  {
    key: "out_for_delivery",
    label: "On the way",
    shortLabel: "Out for delivery",
    description: "Rider or courier van is approaching your drop-off zone.",
  },
  {
    key: "delivered",
    label: "Delivered",
    shortLabel: "Delivered",
    description: "Handover confirmed at destination.",
  },
] as const

const STAGE_PROGRESS_PERCENT: Record<string, number> = {
  accepted: 12,
  packing: 34,
  dispatched: 56,
  out_for_delivery: 82,
  delivered: 100,
}

type OrderTrackingMapProps = {
  order?: HttpTypes.StoreOrder | null
  shipment: OrderShipment | null
}

export default function OrderTrackingMap({
  order,
  shipment,
}: OrderTrackingMapProps) {
  const milestones = shipment?.events?.milestones ?? []
  const currentStatus = shipment?.status ?? "accepted"
  const activeStageIndex = Math.max(
    0,
    TRACKING_STAGES.findIndex((s) => s.key === currentStatus)
  )
  const [selectedStageIndex, setSelectedStageIndex] = useState<number>(activeStageIndex)

  const address = order?.shipping_address
  const destinationCity =
    [address?.city, address?.province].filter(Boolean).join(", ") ||
    "Kenya destination"
  const destinationStreet = [address?.address_1, address?.address_2]
    .filter(Boolean)
    .join(", ")
  const destinationQuery = [
    address?.address_1,
    address?.city,
    address?.province,
    "Kenya",
  ]
    .filter(Boolean)
    .join(", ")
  const mapsSearchUrl = destinationQuery
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(destinationQuery)}`
    : null

  const progressPct = shipment
    ? (STAGE_PROGRESS_PERCENT[currentStatus] ?? 18)
    : 8

  const selectedStage = TRACKING_STAGES[selectedStageIndex] ?? TRACKING_STAGES[0]
  const matchedMilestone = milestones
    .filter((m) => m.status === selectedStage.key)
    .at(-1)

  const courierLabel = shipment?.courier || "Discreet Courier"
  const transitHubLabel = shipment?.courier
    ? `${shipment.courier} Hub`
    : "Regional Courier Hub"

  return (
    <div
      className="mt-4 overflow-hidden rounded-card border border-line bg-[#140E0C] text-[#F7EFE6]"
      data-testid="order-tracking-map"
    >
      {/* Top status bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex size-8 items-center justify-center rounded-pill bg-[#E5C29F]/15 text-[#E5C29F]">
            <Truck size={16} aria-hidden="true" />
          </span>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B6A79A]">
              Live delivery route
            </p>
            <p className="text-[14px] font-medium text-[#F7EFE6]">
              {shipment
                ? currentStatus.replaceAll("_", " ")
                : "Preparing at Nairobi Hub"}
              {" · "}
              <span className="text-[#E5C29F]">{courierLabel}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-pill border border-white/12 bg-white/[0.04] px-3 py-1 text-[11px] font-medium text-[#D8CBC0]">
            <ShieldCheck size={13} className="text-[#E5C29F]" aria-hidden="true" />
            <span>Discreet parcel</span>
          </span>
          {shipment?.estimated_delivery_at ? (
            <span className="rounded-pill border border-[#E5C29F]/30 bg-[#E5C29F]/10 px-3 py-1 text-[11px] font-medium text-[#E5C29F]">
              ETA:{" "}
              {new Intl.DateTimeFormat("en-KE", {
                dateStyle: "medium",
                timeStyle: "short",
              }).format(new Date(shipment.estimated_delivery_at))}
            </span>
          ) : null}
        </div>
      </div>

      {/* Stylized interactive SVG route map */}
      <div className="relative px-4 pt-5 pb-4 sm:px-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 35%, rgba(229,194,159,0.28), transparent 48%), radial-gradient(circle at 82% 55%, rgba(229,194,159,0.22), transparent 45%), linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)",
            backgroundSize: "100% 100%, 100% 100%, 28px 28px, 28px 28px",
          }}
        />

        <div className="relative">
          <svg
            viewBox="0 0 600 120"
            className="h-24 w-full overflow-visible sm:h-28"
            role="img"
            aria-label={`Delivery route from Nairobi Dispatch Hub to ${destinationCity}`}
          >
            {/* Dashed base route curve */}
            <path
              d="M 55 76 Q 180 28 300 60 T 545 50"
              fill="none"
              stroke="rgba(255,255,255,0.18)"
              strokeWidth="3"
              strokeDasharray="6 6"
              strokeLinecap="round"
            />
            {/* Highlighted progress route curve */}
            <path
              d="M 55 76 Q 180 28 300 60 T 545 50"
              fill="none"
              stroke="#E5C29F"
              strokeWidth="3.5"
              strokeLinecap="round"
              pathLength={100}
              strokeDasharray="100"
              strokeDashoffset={Math.max(0, 100 - progressPct)}
              className="transition-all duration-700"
            />

            {/* Origin pin: Westlands Dispatch Hub */}
            <g transform="translate(55, 76)">
              <circle r="11" fill="rgba(229,194,159,0.18)" />
              <circle r="6" fill="#E5C29F" />
            </g>

            {/* Mid hub pin */}
            <g transform="translate(300, 60)">
              <circle
                r="10"
                fill={
                  activeStageIndex >= 2
                    ? "rgba(229,194,159,0.22)"
                    : "rgba(255,255,255,0.08)"
                }
              />
              <circle
                r="5.5"
                fill={activeStageIndex >= 2 ? "#E5C29F" : "#7A6A5E"}
              />
            </g>

            {/* Destination pin */}
            <g transform="translate(545, 50)">
              {activeStageIndex >= 3 ? (
                <circle r="16" fill="rgba(229,194,159,0.2)">
                  <animate
                    attributeName="r"
                    values="10;18;10"
                    dur="2.4s"
                    repeatCount="indefinite"
                  />
                  <animate
                    attributeName="opacity"
                    values="0.55;0.12;0.55"
                    dur="2.4s"
                    repeatCount="indefinite"
                  />
                </circle>
              ) : null}
              <circle
                r="11"
                fill={
                  activeStageIndex === 4
                    ? "#34D399"
                    : activeStageIndex >= 3
                      ? "#E5C29F"
                      : "rgba(255,255,255,0.1)"
                }
              />
              <circle
                r="5.5"
                fill={activeStageIndex >= 3 ? "#140E0C" : "#9E8D80"}
              />
            </g>
          </svg>

          {/* Route endpoint labels */}
          <div className="mt-1 grid grid-cols-3 gap-2 text-[11px] sm:text-[12px]">
            <div className="text-left">
              <span className="block font-semibold text-[#E5C29F]">Origin</span>
              <span className="block truncate text-[#D8CBC0]">
                Westlands Hub, Nairobi
              </span>
            </div>
            <div className="text-center">
              <span className="block font-semibold text-[#CFC3B8]">
                Transit
              </span>
              <span className="block truncate text-[#B6A79A]">
                {transitHubLabel}
              </span>
            </div>
            <div className="text-right">
              <span className="block font-semibold text-[#E5C29F]">
                Destination
              </span>
              <span className="block truncate text-[#F7EFE6]">
                {destinationCity}
              </span>
              {destinationStreet ? (
                <span className="block truncate text-[11px] text-[#B6A79A]">
                  {destinationStreet}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {/* Interactive 5-stage selector strip */}
      <div className="border-t border-white/10 bg-black/20 px-4 py-3.5 sm:px-5">
        <div
          className="grid grid-cols-5 gap-1.5 sm:gap-2"
          role="tablist"
          aria-label="Shipment route stages"
        >
          {TRACKING_STAGES.map((stage, index) => {
            const reached = shipment ? index <= activeStageIndex : index === 0
            const selected = index === selectedStageIndex
            return (
              <button
                key={stage.key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setSelectedStageIndex(index)}
                className={`flex flex-col items-center gap-1 rounded-tile border px-1.5 py-2 text-center transition-colors ${
                  selected
                    ? "border-[#E5C29F] bg-[#E5C29F]/15 text-[#F7EFE6]"
                    : reached
                      ? "border-white/15 bg-white/[0.05] text-[#D8CBC0] hover:bg-white/10"
                      : "border-white/5 bg-transparent text-[#7C6D61] hover:border-white/15"
                }`}
              >
                <span
                  className={`flex size-5 items-center justify-center rounded-pill text-[10px] font-bold ${
                    reached
                      ? "bg-[#E5C29F] text-[#140E0C]"
                      : "border border-white/20 text-[#7C6D61]"
                  }`}
                >
                  {reached ? <Check size={12} /> : index + 1}
                </span>
                <span className="line-clamp-1 text-[10px] font-medium sm:text-[11px]">
                  {stage.label}
                </span>
              </button>
            )
          })}
        </div>

        {/* Selected stage detail bar */}
        <div className="mt-3 flex flex-col justify-between gap-2 rounded-tile border border-white/10 bg-white/[0.04] px-3.5 py-2.5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <PackageCheck
              size={16}
              className="mt-0.5 shrink-0 text-[#E5C29F]"
              aria-hidden="true"
            />
            <div>
              <p className="text-[12px] font-semibold text-[#F7EFE6]">
                {selectedStage.shortLabel}
                {matchedMilestone?.occurred_at ? (
                  <span className="ml-2 font-normal text-[#B6A79A]">
                    ·{" "}
                    {new Date(matchedMilestone.occurred_at).toLocaleString(
                      "en-KE",
                      {
                        dateStyle: "medium",
                        timeStyle: "short",
                      }
                    )}
                  </span>
                ) : null}
              </p>
              <p className="text-[12px] text-[#B6A79A]">
                {selectedStage.description}
              </p>
            </div>
          </div>

          {mapsSearchUrl ? (
            <a
              href={mapsSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-pill border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-medium text-[#E5C29F] transition-colors hover:bg-white/10 sm:self-center"
            >
              <MapPin size={12} aria-hidden="true" />
              <span>Area map</span>
              <ExternalLink size={11} aria-hidden="true" />
            </a>
          ) : null}
        </div>
      </div>
    </div>
  )
}
