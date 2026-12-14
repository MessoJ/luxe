import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { LUXE_MARKETING_MODULE } from "../modules/luxe-marketing/constants"
import type LuxeMarketingService from "../modules/luxe-marketing/service"

type RawPgExecutor = {
  raw: (sql: string, bindings?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>
}

export type DashboardMetrics = {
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

export function roundKes(value: unknown): number {
  const num = Number(value ?? 0)
  return Number.isFinite(num) ? Number(num.toFixed(2)) : 0
}

export function combineCampaignAttribution(
  ordersBySourceRows: {
    source: string
    campaign: string
    orders: number
    revenue_kes: number
  }[],
  spendRows: { source: string; campaign: string; spend_kes: number }[],
) {
  const map = new Map<
    string,
    {
      source: string
      campaign: string
      orders: number
      revenue_kes: number
      spend_kes: number
    }
  >()

  const getKey = (source: string, campaign: string) =>
    `${source.toLowerCase()}::${campaign}`

  for (const row of ordersBySourceRows) {
    const key = getKey(row.source, row.campaign)
    const current = map.get(key) ?? {
      source: row.source.toLowerCase(),
      campaign: row.campaign,
      orders: 0,
      revenue_kes: 0,
      spend_kes: 0,
    }
    current.orders += Number(row.orders || 0)
    current.revenue_kes = roundKes(current.revenue_kes + Number(row.revenue_kes || 0))
    map.set(key, current)
  }

  for (const row of spendRows) {
    const key = getKey(row.source, row.campaign)
    const current = map.get(key) ?? {
      source: row.source.toLowerCase(),
      campaign: row.campaign,
      orders: 0,
      revenue_kes: 0,
      spend_kes: 0,
    }
    current.spend_kes = roundKes(current.spend_kes + Number(row.spend_kes || 0))
    map.set(key, current)
  }

  return Array.from(map.values())
    .map((row) => ({
      ...row,
      roas:
        row.spend_kes > 0
          ? Number((row.revenue_kes / row.spend_kes).toFixed(2))
          : null,
    }))
    .sort((left, right) => right.revenue_kes - left.revenue_kes || right.spend_kes - left.spend_kes)
}

export async function queryDashboardMetrics(
  container: MedusaContainer,
  options: { days?: number; lowStockThreshold?: number } = {},
): Promise<DashboardMetrics> {
  const windowDays = Math.min(Math.max(Number(options.days ?? 30) || 30, 1), 365)
  const lowStockThreshold = Math.max(Number(options.lowStockThreshold ?? 5), 0)
  const pg = container.resolve(
    ContainerRegistrationKeys.PG_CONNECTION,
  ) as RawPgExecutor
  const marketingService =
    container.resolve<LuxeMarketingService>(LUXE_MARKETING_MODULE)

  const [
    salesByDayResult,
    topProductsResult,
    lowStockResult,
    abandonedCartsResult,
    returnsResult,
    ordersByStatusResult,
    ordersBySourceResult,
    spendEntries,
  ] = await Promise.all([
    pg.raw(
      `
      SELECT
        TO_CHAR(o.created_at AT TIME ZONE 'Africa/Nairobi', 'YYYY-MM-DD') AS date,
        COUNT(*)::int AS orders,
        COALESCE(SUM(COALESCE((os.totals->>'current_order_total')::numeric, (os.totals->>'original_order_total')::numeric, 0)), 0)::numeric AS revenue_kes
      FROM "order" o
      LEFT JOIN "order_summary" os
        ON os.order_id = o.id
        AND os.version = o.version
        AND os.deleted_at IS NULL
      WHERE o.deleted_at IS NULL
        AND o.is_draft_order = false
        AND o.status::text <> 'canceled'
        AND o.created_at >= NOW() - (CAST(? AS integer) * INTERVAL '1 day')
      GROUP BY 1
      ORDER BY 1 ASC
      `,
      [windowDays],
    ),
    pg.raw(
      `
      SELECT
        oli.product_id AS product_id,
        MAX(oli.product_title) AS title,
        COALESCE(SUM(oi.quantity), 0)::numeric AS units_sold,
        COALESCE(SUM(oi.quantity * COALESCE(oi.unit_price, oli.unit_price, 0)), 0)::numeric AS revenue_kes
      FROM "order_item" oi
      INNER JOIN "order_line_item" oli ON oli.id = oi.item_id AND oli.deleted_at IS NULL
      INNER JOIN "order" o ON o.id = oi.order_id AND o.version = oi.version
      WHERE oi.deleted_at IS NULL
        AND o.deleted_at IS NULL
        AND o.is_draft_order = false
        AND o.status::text <> 'canceled'
        AND oli.product_id IS NOT NULL
      GROUP BY oli.product_id
      ORDER BY revenue_kes DESC, units_sold DESC
      LIMIT 10
      `,
    ),
    pg.raw(
      `
      SELECT
        pv.id AS variant_id,
        p.id AS product_id,
        p.title AS product_title,
        pv.title AS variant_title,
        pv.sku AS sku,
        COALESCE(il.stocked_quantity, 0)::numeric AS stocked_quantity,
        COALESCE(il.reserved_quantity, 0)::numeric AS reserved_quantity,
        (COALESCE(il.stocked_quantity, 0) - COALESCE(il.reserved_quantity, 0))::numeric AS available_quantity
      FROM "inventory_level" il
      INNER JOIN "product_variant_inventory_item" pvii
        ON pvii.inventory_item_id = il.inventory_item_id AND pvii.deleted_at IS NULL
      INNER JOIN "product_variant" pv
        ON pv.id = pvii.variant_id AND pv.deleted_at IS NULL
      INNER JOIN "product" p
        ON p.id = pv.product_id AND p.deleted_at IS NULL
      WHERE il.deleted_at IS NULL
        AND pv.manage_inventory = true
        AND (COALESCE(il.stocked_quantity, 0) - COALESCE(il.reserved_quantity, 0)) <= ?
      ORDER BY available_quantity ASC, p.title ASC
      LIMIT 25
      `,
      [lowStockThreshold],
    ),
    pg.raw(
      `
      SELECT
        COUNT(DISTINCT c.id)::int AS count,
        COALESCE(SUM(cli.quantity * cli.unit_price), 0)::numeric AS value_kes
      FROM "cart" c
      INNER JOIN "cart_line_item" cli
        ON cli.cart_id = c.id AND cli.deleted_at IS NULL
      WHERE c.deleted_at IS NULL
        AND c.completed_at IS NULL
      `,
    ),
    pg.raw(
      `
      SELECT
        (SELECT COUNT(*)::int FROM "return" r WHERE r.deleted_at IS NULL AND r.canceled_at IS NULL) AS return_count,
        (SELECT COUNT(*)::int FROM "order" o WHERE o.deleted_at IS NULL AND o.is_draft_order = false AND o.status::text <> 'canceled') AS active_order_count
      `,
    ),
    pg.raw(
      `
      SELECT
        o.status::text AS status,
        COUNT(*)::int AS count,
        COALESCE(SUM(COALESCE((os.totals->>'current_order_total')::numeric, (os.totals->>'original_order_total')::numeric, 0)), 0)::numeric AS revenue_kes
      FROM "order" o
      LEFT JOIN "order_summary" os
        ON os.order_id = o.id
        AND os.version = o.version
        AND os.deleted_at IS NULL
      WHERE o.deleted_at IS NULL
        AND o.is_draft_order = false
      GROUP BY 1
      ORDER BY count DESC
      `,
    ),
    pg.raw(
      `
      SELECT
        LOWER(COALESCE(NULLIF(o.metadata->'attribution'->>'utm_source', ''), 'direct')) AS source,
        COALESCE(NULLIF(o.metadata->'attribution'->>'utm_campaign', ''), '(direct)') AS campaign,
        COUNT(*)::int AS orders,
        COALESCE(SUM(COALESCE((os.totals->>'current_order_total')::numeric, (os.totals->>'original_order_total')::numeric, 0)), 0)::numeric AS revenue_kes
      FROM "order" o
      LEFT JOIN "order_summary" os
        ON os.order_id = o.id
        AND os.version = o.version
        AND os.deleted_at IS NULL
      WHERE o.deleted_at IS NULL
        AND o.is_draft_order = false
        AND o.status::text <> 'canceled'
      GROUP BY 1, 2
      ORDER BY revenue_kes DESC
      `,
    ),
    marketingService.listAdSpendEntries({}),
  ])

  const salesByDay = salesByDayResult.rows.map((row) => ({
    date: String(row.date),
    orders: Number(row.orders || 0),
    revenue_kes: roundKes(row.revenue_kes),
  }))

  const ordersByStatus = ordersByStatusResult.rows.map((row) => ({
    status: String(row.status),
    count: Number(row.count || 0),
    revenue_kes: roundKes(row.revenue_kes),
  }))

  const nonCanceledOrders = ordersByStatus.filter(
    (entry) => entry.status !== "canceled",
  )
  const orderCount = nonCanceledOrders.reduce((sum, entry) => sum + entry.count, 0)
  const totalRevenueKes = roundKes(
    nonCanceledOrders.reduce((sum, entry) => sum + entry.revenue_kes, 0),
  )

  const abandonedRow = abandonedCartsResult.rows[0] ?? {}
  const returnRow = returnsResult.rows[0] ?? {}
  const returnCount = Number(returnRow.return_count || 0)
  const activeOrderCount = Number(returnRow.active_order_count || 0)
  const returnRatePercent =
    activeOrderCount > 0
      ? Number(((returnCount / activeOrderCount) * 100).toFixed(2))
      : 0

  const topProducts = topProductsResult.rows.map((row) => ({
    product_id: String(row.product_id),
    title: String(row.title ?? "Untitled product"),
    units_sold: Number(row.units_sold || 0),
    revenue_kes: roundKes(row.revenue_kes),
  }))

  const lowStock = lowStockResult.rows.map((row) => ({
    variant_id: String(row.variant_id),
    product_id: String(row.product_id),
    product_title: String(row.product_title ?? ""),
    variant_title: String(row.variant_title ?? ""),
    sku: row.sku ? String(row.sku) : null,
    stocked_quantity: Number(row.stocked_quantity || 0),
    reserved_quantity: Number(row.reserved_quantity || 0),
    available_quantity: Number(row.available_quantity || 0),
  }))

  const ordersBySource = combineCampaignAttribution(
    ordersBySourceResult.rows.map((row) => ({
      source: String(row.source || "direct"),
      campaign: String(row.campaign || "(direct)"),
      orders: Number(row.orders || 0),
      revenue_kes: roundKes(row.revenue_kes),
    })),
    spendEntries.map((entry) => ({
      source: entry.source,
      campaign: entry.campaign,
      spend_kes: entry.spend_kes,
    })),
  )

  return {
    window_days: windowDays,
    summary: {
      total_revenue_kes: totalRevenueKes,
      order_count: orderCount,
      average_order_value_kes:
        orderCount > 0 ? roundKes(totalRevenueKes / orderCount) : 0,
      abandoned_carts_count: Number(abandonedRow.count || 0),
      abandoned_carts_value_kes: roundKes(abandonedRow.value_kes),
      return_count: returnCount,
      return_rate_percent: returnRatePercent,
      low_stock_count: lowStock.length,
    },
    sales_by_day: salesByDay,
    top_products: topProducts,
    low_stock: lowStock,
    orders_by_status: ordersByStatus,
    orders_by_source: ordersBySource,
  }
}
