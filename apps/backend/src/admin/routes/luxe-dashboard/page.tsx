import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Badge, Button, Container, Heading, Select } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { Link } from "react-router-dom"
import {
  formatKes,
  LuxeEmptyState,
  LuxeMetricCard,
  LuxePageHeader,
} from "../../components/luxe-admin-ui"
import { sdk } from "../../lib/sdk"

type DashboardMetrics = {
  window_days: number
  summary: {
    total_revenue_kes: number
    order_count: number
    average_order_value_kes: number
    abandoned_carts_count: number
    abandoned_carts_value_kes: number
    return_count: number
    return_rate_percent: number
    low_stock_count: number
  }
  sales_by_day: { date: string; revenue_kes: number; orders: number }[]
  top_products: {
    product_id: string
    title: string
    units_sold: number
    revenue_kes: number
  }[]
  low_stock: {
    variant_id: string
    product_id: string
    product_title: string
    variant_title: string
    sku: string | null
    stocked_quantity: number
    reserved_quantity: number
    available_quantity: number
  }[]
  orders_by_status: { status: string; count: number; revenue_kes: number }[]
  orders_by_source: {
    source: string
    campaign: string
    orders: number
    revenue_kes: number
    spend_kes: number
    roas: number | null
  }[]
}

const DAILY_TASKS = [
  {
    title: "Dispatch customer orders",
    description: "Mark orders ready, out for delivery, or delivered.",
    to: "/shipments",
  },
  {
    title: "Review return requests",
    description: "Check hygiene-seal attestations and approve or refuse returns.",
    to: "/luxe-returns",
  },
  {
    title: "Moderate customer reviews",
    description: "Publish verified fit feedback onto product pages.",
    to: "/reviews",
  },
  {
    title: "Update website banners & sales",
    description: "Schedule top announcement bars, promo banners, and sale windows.",
    to: "/content-blocks",
  },
  {
    title: "Edit Shop the Look sets",
    description: "Update lookbook photos, colours, pieces, and bundle prices.",
    to: "/looks",
  },
  {
    title: "Payments & M-Pesa check",
    description: "Inspect recent Paystack and M-Pesa transactions.",
    to: "/luxe-payments",
  },
  {
    title: "Campaigns & ad spend",
    description: "Track orders by traffic source and upload Meta/TikTok/Google spend.",
    to: "/marketing",
  },
  {
    title: "WhatsApp concierge & alerts",
    description: "Manage customer chat shortcuts, admin order alerts, and inquiry forwarding.",
    to: "/whatsapp-alerts",
  },
  {
    title: "Storefront settings",
    description: "Control announcement bars, hero copy, studio theme, and discreet delivery labels.",
    to: "/settings/storefront",
  },
  {
    title: "Marketing pixels & settings",
    description: "Owner setup for Meta, TikTok, and Google tags.",
    to: "/settings/marketing",
  },
] as const

const ORDER_STATUS_LABEL: Record<string, string> = {
  pending: "New / Pending",
  completed: "Completed",
  requires_action: "Needs attention",
  canceled: "Canceled",
  archived: "Archived",
}

const LuxeDashboardPage = () => {
  const [days, setDays] = useState("30")

  const dashboardQuery = useQuery({
    queryKey: ["luxe-analytics-dashboard", days],
    queryFn: () =>
      sdk.client.fetch<{ dashboard: DashboardMetrics }>(
        `/admin/analytics/dashboard?days=${encodeURIComponent(days)}`,
      ),
  })

  const dashboard = dashboardQuery.data?.dashboard
  const maxDayRevenue = Math.max(
    1,
    ...(dashboard?.sales_by_day.map((entry) => entry.revenue_kes) ?? [1]),
  )

  return (
    <Container className="divide-y p-0 pb-24 sm:pb-6">
      <LuxePageHeader
        title="Store overview"
        description="Your daily summary of store revenue, orders, stock health, and quick shortcuts for managing Luxe & Lace without technical tools."
        showQuickNav={false}
        actions={
          <div className="flex items-center gap-2">
            <Select value={days} onValueChange={setDays}>
              <Select.Trigger aria-label="Reporting window" className="w-36">
                <Select.Value />
              </Select.Trigger>
              <Select.Content>
                <Select.Item value="7">Last 7 days</Select.Item>
                <Select.Item value="30">Last 30 days</Select.Item>
                <Select.Item value="90">Last 90 days</Select.Item>
              </Select.Content>
            </Select>
            <Button
              variant="secondary"
              size="small"
              onClick={() => void dashboardQuery.refetch()}
              isLoading={dashboardQuery.isFetching}
            >
              Refresh
            </Button>
          </div>
        }
      />

      {dashboardQuery.isLoading && (
        <p className="p-6 text-sm text-ui-fg-subtle">
          Loading store metrics…
        </p>
      )}

      {dashboardQuery.isError && (
        <div className="p-6" role="alert">
          <p className="text-sm text-ui-fg-error">
            Could not load Store overview:{" "}
            {dashboardQuery.error?.message ??
              "Only Luxe Admin owners can view store financial figures."}
          </p>
        </div>
      )}

      {dashboard && (
        <div className="space-y-6 p-4 sm:p-6">
          <section
            aria-label="Key store figures"
            className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
            data-testid="dashboard-kpi-grid"
          >
            <LuxeMetricCard
              label="Total revenue"
              value={formatKes(dashboard.summary.total_revenue_kes)}
              hint={`${dashboard.summary.order_count} active orders`}
              badge={{ text: "Live DB", color: "green" }}
            />
            <LuxeMetricCard
              label="Average order value"
              value={formatKes(dashboard.summary.average_order_value_kes)}
              hint="Per completed & pending order"
            />
            <LuxeMetricCard
              label="Incomplete bags"
              value={`${dashboard.summary.abandoned_carts_count}`}
              hint={`${formatKes(dashboard.summary.abandoned_carts_value_kes)} in open bags`}
              badge={
                dashboard.summary.abandoned_carts_count > 0
                  ? { text: "Active", color: "orange" }
                  : undefined
              }
            />
            <LuxeMetricCard
              label="Return rate"
              value={`${dashboard.summary.return_rate_percent}%`}
              hint={`${dashboard.summary.return_count} return requests`}
              badge={
                dashboard.summary.return_rate_percent > 10
                  ? { text: "Review", color: "red" }
                  : { text: "Healthy", color: "green" }
              }
              actionLabel="Returns"
              actionTo="/luxe-returns"
            />
          </section>

          <section aria-label="Daily operations shortcuts">
            <Heading level="h2" className="text-base">
              Quick store tasks
            </Heading>
            <p className="mt-0.5 text-xs text-ui-fg-subtle">
              Jump directly to common non-technical workflows.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {DAILY_TASKS.map((task) => (
                <Link
                  key={task.to}
                  to={task.to}
                  className="flex flex-col justify-between gap-2 rounded-lg border border-ui-border-base bg-ui-bg-base p-4 transition-colors hover:border-ui-border-strong hover:bg-ui-bg-subtle"
                >
                  <div>
                    <p className="text-sm font-medium text-ui-fg-base">
                      {task.title}
                    </p>
                    <p className="mt-1 text-xs text-ui-fg-subtle">
                      {task.description}
                    </p>
                  </div>
                  <span className="text-xs font-medium text-ui-fg-interactive">
                    Open →
                  </span>
                </Link>
              ))}
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <Container className="p-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <Heading level="h2" className="text-base">
                    Sales by day ({dashboard.window_days}d)
                  </Heading>
                  <p className="text-xs text-ui-fg-subtle">
                    Tax-inclusive KES totals grouped by Nairobi date.
                  </p>
                </div>
              </div>
              {dashboard.sales_by_day.length === 0 ? (
                <LuxeEmptyState
                  title="No orders in this window yet"
                  description="Once shoppers complete checkout, daily totals appear here automatically."
                />
              ) : (
                <ul className="mt-4 space-y-2.5">
                  {dashboard.sales_by_day.slice(-14).map((day) => {
                    const widthPct = Math.max(
                      4,
                      Math.round((day.revenue_kes / maxDayRevenue) * 100),
                    )
                    return (
                      <li key={day.date} className="space-y-1 text-xs">
                        <div className="flex justify-between gap-2">
                          <span className="font-medium text-ui-fg-base">
                            {day.date}
                          </span>
                          <span className="text-ui-fg-subtle">
                            {day.orders} orders · {formatKes(day.revenue_kes)}
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-ui-bg-subtle">
                          <div
                            className="h-full rounded-full bg-ui-bg-interactive"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Container>

            <Container className="p-5">
              <Heading level="h2" className="text-base">
                Orders by status &amp; traffic source
              </Heading>
              <p className="text-xs text-ui-fg-subtle">
                Compare order fulfillment progress and consented campaign traffic.
              </p>

              <div className="mt-4 space-y-4">
                <div>
                  <p className="mb-2 text-xs font-medium text-ui-fg-subtle">
                    Order status breakdown
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {dashboard.orders_by_status.map((row) => (
                      <Badge key={row.status} color="grey">
                        {ORDER_STATUS_LABEL[row.status] ?? row.status}:{" "}
                        {row.count}
                      </Badge>
                    ))}
                    {!dashboard.orders_by_status.length && (
                      <span className="text-xs text-ui-fg-subtle">
                        No orders recorded yet.
                      </span>
                    )}
                  </div>
                </div>

                <div className="border-t border-ui-border-base pt-3">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-xs font-medium text-ui-fg-subtle">
                      Top traffic sources
                    </p>
                    <Link
                      to="/marketing"
                      className="text-xs font-medium text-ui-fg-interactive hover:underline"
                    >
                      Full campaign report →
                    </Link>
                  </div>
                  {dashboard.orders_by_source.length === 0 ? (
                    <p className="text-xs text-ui-fg-subtle">
                      No attributed orders yet.
                    </p>
                  ) : (
                    <div className="overflow-x-auto rounded border border-ui-border-base">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-ui-bg-subtle text-ui-fg-subtle">
                          <tr>
                            <th className="px-3 py-2 font-medium">Source</th>
                            <th className="px-3 py-2 font-medium">Campaign</th>
                            <th className="px-3 py-2 font-medium">Orders</th>
                            <th className="px-3 py-2 font-medium">Revenue</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-ui-border-base">
                          {dashboard.orders_by_source.slice(0, 6).map((row) => (
                            <tr key={`${row.source}-${row.campaign}`}>
                              <td className="px-3 py-2 font-medium">
                                {row.source}
                              </td>
                              <td className="px-3 py-2 text-ui-fg-subtle">
                                {row.campaign}
                              </td>
                              <td className="px-3 py-2">{row.orders}</td>
                              <td className="px-3 py-2">
                                {formatKes(row.revenue_kes)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </Container>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Container className="p-5">
              <Heading level="h2" className="text-base">
                Top selling products
              </Heading>
              <p className="text-xs text-ui-fg-subtle">
                Best performers by revenue and units ordered.
              </p>
              {dashboard.top_products.length === 0 ? (
                <LuxeEmptyState
                  title="No product sales yet"
                  description="Top sellers appear automatically after your first orders."
                />
              ) : (
                <div className="mt-3 overflow-x-auto rounded border border-ui-border-base">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-ui-bg-subtle text-ui-fg-subtle">
                      <tr>
                        <th className="px-3 py-2 font-medium">Piece</th>
                        <th className="px-3 py-2 font-medium">Units</th>
                        <th className="px-3 py-2 font-medium">Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ui-border-base">
                      {dashboard.top_products.map((item) => (
                        <tr key={item.product_id}>
                          <td className="px-3 py-2 font-medium">
                            <Link
                              to={`/products/${item.product_id}`}
                              className="hover:underline"
                            >
                              {item.title}
                            </Link>
                          </td>
                          <td className="px-3 py-2">{item.units_sold}</td>
                          <td className="px-3 py-2">
                            {formatKes(item.revenue_kes)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Container>

            <Container className="p-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <Heading level="h2" className="text-base">
                    Low stock alerts
                  </Heading>
                  <p className="text-xs text-ui-fg-subtle">
                    Sizes with 5 or fewer available units right now.
                  </p>
                </div>
                <Badge
                  color={dashboard.summary.low_stock_count > 0 ? "orange" : "green"}
                >
                  {dashboard.summary.low_stock_count} variants
                </Badge>
              </div>
              {dashboard.low_stock.length === 0 ? (
                <LuxeEmptyState
                  title="All sizes look stocked"
                  description="No tracked variants are at or below 5 available units."
                />
              ) : (
                <div className="mt-3 overflow-x-auto rounded border border-ui-border-base">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-ui-bg-subtle text-ui-fg-subtle">
                      <tr>
                        <th className="px-3 py-2 font-medium">Product &amp; Size</th>
                        <th className="px-3 py-2 font-medium">Available</th>
                        <th className="px-3 py-2 font-medium">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ui-border-base">
                      {dashboard.low_stock.slice(0, 12).map((row) => (
                        <tr key={row.variant_id}>
                          <td className="px-3 py-2">
                            <p className="font-medium">{row.product_title}</p>
                            <p className="text-ui-fg-subtle">
                              {row.variant_title}
                              {row.sku ? ` · ${row.sku}` : ""}
                            </p>
                          </td>
                          <td className="px-3 py-2">
                            <Badge
                              color={
                                row.available_quantity <= 0 ? "red" : "orange"
                              }
                            >
                              {row.available_quantity} left
                            </Badge>
                          </td>
                          <td className="px-3 py-2">
                            <Link
                              to={`/products/${row.product_id}`}
                              className="text-ui-fg-interactive hover:underline"
                            >
                              Restock
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Container>
          </div>
        </div>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Store overview",
  rank: 1,
  permissions: "dashboard:read",
})

export default LuxeDashboardPage
