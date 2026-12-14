import { Badge, Button, Container, Heading } from "@medusajs/ui"
import type { ReactNode } from "react"
import { Link, useLocation } from "react-router-dom"
import { LuxeWordmark } from "./luxe-wordmark"

export const ADMIN_OPERATIONS_LINKS = [
  { label: "Store overview", to: "/luxe-dashboard" },
  { label: "Orders & dispatch", to: "/shipments" },
  { label: "Catalog, looks & 3D", to: "/looks" },
  { label: "Banners & sales", to: "/content-blocks" },
  { label: "Customer care", to: "/reviews" },
  { label: "WhatsApp alerts", to: "/whatsapp-alerts" },
  { label: "Campaigns & ROAS", to: "/marketing" },
] as const

export const ORDERS_WORKSPACE_TABS = [
  { label: "Dispatch & shipments", to: "/shipments" },
  { label: "Returns & hygiene", to: "/luxe-returns" },
  { label: "Payments & M-Pesa", to: "/luxe-payments" },
] as const

export const CUSTOMER_CARE_TABS = [
  { label: "Review moderation", to: "/reviews" },
  { label: "Data deletion requests", to: "/customer-data-deletion-requests" },
  { label: "Email previews", to: "/email-previews" },
] as const

export const SETTINGS_WORKSPACE_TABS = [
  { label: "Team & access", to: "/settings/team-access" },
  { label: "Storefront", to: "/settings/storefront" },
  { label: "Marketing & pixels", to: "/settings/marketing" },
] as const

export function formatKes(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0)
  const safe = Number.isFinite(num) ? num : 0
  return `KES ${safe.toLocaleString("en-KE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export function formatNairobiTime(value: string | Date | null | undefined): string {
  if (!value) return "Not set"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "Invalid date"
  return date.toLocaleString("en-KE", {
    timeZone: "Africa/Nairobi",
    dateStyle: "medium",
    timeStyle: "short",
  })
}

export function LuxePageHeader({
  title,
  description,
  badges,
  actions,
  showQuickNav = true,
}: {
  title: string
  description: string
  badges?: ReactNode
  actions?: ReactNode
  showQuickNav?: boolean
}) {
  const location = useLocation()

  return (
    <header className="border-b border-ui-border-base bg-gradient-to-b from-ui-bg-subtle to-ui-bg-base px-4 py-5 sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <LuxeWordmark />
            {location.pathname !== "/luxe-dashboard" && (
              <Link
                to="/luxe-dashboard"
                className="text-xs font-medium text-ui-fg-subtle underline underline-offset-4 hover:text-ui-fg-base"
              >
                Back to Store overview
              </Link>
            )}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <Heading level="h1">{title}</Heading>
            {badges}
          </div>
          <p className="mt-1 max-w-2xl text-sm text-ui-fg-subtle">
            {description}
          </p>
        </div>
        {actions ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {actions}
          </div>
        ) : null}
      </div>

      {showQuickNav && (
        <nav
          aria-label="Luxe quick shortcuts"
          className="mt-4 hidden flex-nowrap gap-1.5 overflow-x-auto border-t border-ui-border-base pt-3 pb-1 sm:flex"
        >
          {ADMIN_OPERATIONS_LINKS.map((item) => {
            const active =
              location.pathname === item.to ||
              location.pathname.startsWith(`${item.to}/`)
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "bg-ui-bg-interactive text-ui-fg-on-color"
                    : "border border-ui-border-base bg-ui-bg-base text-ui-fg-subtle hover:border-ui-border-strong hover:text-ui-fg-base"
                }`}
              >
                {item.label}
              </Link>
            )
          })}
        </nav>
      )}
    </header>
  )
}

export function LuxeSectionTabs({
  label,
  items,
}: {
  label: string
  items: readonly { label: string; to: string }[]
}) {
  const location = useLocation()
  return (
    <nav
      aria-label={label}
      className="flex flex-nowrap gap-2 overflow-x-auto bg-ui-bg-subtle/60 px-4 py-3 sm:px-6"
    >
      {items.map((item) => {
        const active =
          location.pathname === item.to ||
          location.pathname.startsWith(`${item.to}/`)
        return (
          <Link
            key={item.to}
            to={item.to}
            aria-current={active ? "page" : undefined}
            className={`inline-flex min-h-9 shrink-0 items-center rounded-lg border px-3.5 text-xs font-medium transition-colors ${
              active
                ? "border-ui-border-strong bg-ui-bg-base text-ui-fg-base shadow-elevation-card-rest"
                : "border-ui-border-base bg-transparent text-ui-fg-subtle hover:bg-ui-bg-base hover:text-ui-fg-base"
            }`}
          >
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}

export function LuxeMetricCard({
  label,
  value,
  hint,
  badge,
  actionLabel,
  actionTo,
}: {
  label: string
  value: string
  hint: string
  badge?: { text: string; color?: "green" | "orange" | "red" | "blue" | "grey" }
  actionLabel?: string
  actionTo?: string
}) {
  return (
    <Container className="flex flex-col justify-between gap-2 p-3.5 sm:p-4">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-ui-fg-subtle">{label}</span>
        {badge ? (
          <Badge
            color={badge.color ?? "grey"}
            className="shrink-0 whitespace-nowrap"
          >
            {badge.text}
          </Badge>
        ) : null}
      </div>
      <p className="text-xl font-semibold tracking-tight text-ui-fg-base sm:text-2xl">
        {value}
      </p>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-ui-fg-subtle">{hint}</p>
        {actionLabel && actionTo ? (
          <Button size="small" variant="secondary" asChild>
            <Link to={actionTo}>{actionLabel}</Link>
          </Button>
        ) : null}
      </div>
    </Container>
  )
}

export function LuxeEmptyState({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-10 text-center">
      <p className="text-sm font-medium text-ui-fg-base">{title}</p>
      <p className="max-w-md text-xs text-ui-fg-subtle">{description}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  )
}
