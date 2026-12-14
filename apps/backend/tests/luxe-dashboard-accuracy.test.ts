import { describe, expect, it } from "vitest"
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  combineCampaignAttribution,
  queryDashboardMetrics,
} from "../src/lib/luxe-analytics"
import { LUXE_MARKETING_MODULE } from "../src/modules/luxe-marketing/constants"

describe("Phase 6e Dashboard metrics and campaign attribution accuracy", () => {
  it("computes campaign revenue, spend, and ROAS across attributed orders and spend rows", () => {
    const rows = combineCampaignAttribution(
      [
        { source: "Meta", campaign: "seamless_set", orders: 3, revenue_kes: 7650 },
        { source: "meta", campaign: "seamless_set", orders: 1, revenue_kes: 2550 },
        { source: "direct", campaign: "(direct)", orders: 2, revenue_kes: 4000 },
      ],
      [
        { source: "meta", campaign: "seamless_set", spend_kes: 2000 },
        { source: "tiktok", campaign: "holiday_push", spend_kes: 1000 },
      ],
    )

    expect(rows).toEqual([
      {
        source: "meta",
        campaign: "seamless_set",
        orders: 4,
        revenue_kes: 10200,
        spend_kes: 2000,
        roas: 5.1,
      },
      {
        source: "direct",
        campaign: "(direct)",
        orders: 2,
        revenue_kes: 4000,
        spend_kes: 0,
        roas: null,
      },
      {
        source: "tiktok",
        campaign: "holiday_push",
        orders: 0,
        revenue_kes: 0,
        spend_kes: 1000,
        roas: 0,
      },
    ])
  })

  it("matches database aggregates across all 7 queryDashboardMetrics datasets", async () => {
    const sqlResults: Record<string, Record<string, unknown>[]> = {
      salesByDay: [
        { date: "2026-12-07", orders: 2, revenue_kes: "5100.00" },
        { date: "2026-12-08", orders: 1, revenue_kes: "2550.00" },
      ],
      topProducts: [
        {
          product_id: "prod_1",
          title: "Cloud Wireless T-Shirt Bra",
          units_sold: "3",
          revenue_kes: "6600.00",
        },
      ],
      lowStock: [
        {
          variant_id: "var_1",
          product_id: "prod_1",
          product_title: "Cloud Wireless T-Shirt Bra",
          variant_title: "Warm Nude / 34 / B",
          sku: "BRA-CLD-NDE-34B",
          stocked_quantity: "3",
          reserved_quantity: "1",
          available_quantity: "2",
        },
      ],
      abandonedCarts: [{ count: 4, value_kes: "9200.50" }],
      returns: [{ return_count: 1, active_order_count: 3 }],
      ordersByStatus: [
        { status: "completed", count: 2, revenue_kes: "5100.00" },
        { status: "pending", count: 1, revenue_kes: "2550.00" },
        { status: "canceled", count: 1, revenue_kes: "999.00" },
      ],
      ordersBySource: [
        { source: "meta", campaign: "launch", orders: 2, revenue_kes: "5100.00" },
        { source: "direct", campaign: "(direct)", orders: 1, revenue_kes: "2550.00" },
      ],
    }

    const fakePg = {
      async raw(sql: string) {
        if (sql.includes("TO_CHAR")) return { rows: sqlResults.salesByDay }
        if (sql.includes("order_line_item")) return { rows: sqlResults.topProducts }
        if (sql.includes("inventory_level")) return { rows: sqlResults.lowStock }
        if (sql.includes("cart_line_item")) return { rows: sqlResults.abandonedCarts }
        if (sql.includes('FROM "return"')) return { rows: sqlResults.returns }
        if (sql.includes("o.status::text AS status")) return { rows: sqlResults.ordersByStatus }
        return { rows: sqlResults.ordersBySource }
      },
    }

    const fakeMarketingService = {
      async listAdSpendEntries() {
        return [{ source: "meta", campaign: "launch", spend_kes: 1500 }]
      },
    }

    const container = {
      resolve(token: string) {
        if (token === ContainerRegistrationKeys.PG_CONNECTION) return fakePg
        if (token === LUXE_MARKETING_MODULE) return fakeMarketingService
        throw new Error(`Unexpected token: ${token}`)
      },
    } as unknown as MedusaContainer

    const metrics = await queryDashboardMetrics(container, { days: 30 })

    expect(metrics.summary).toEqual({
      total_revenue_kes: 7650,
      order_count: 3,
      average_order_value_kes: 2550,
      abandoned_carts_count: 4,
      abandoned_carts_value_kes: 9200.5,
      return_count: 1,
      return_rate_percent: 33.33,
      low_stock_count: 1,
    })
    expect(metrics.orders_by_source[0]).toEqual({
      source: "meta",
      campaign: "launch",
      orders: 2,
      revenue_kes: 5100,
      spend_kes: 1500,
      roas: 3.4,
    })
    expect(metrics.top_products[0].units_sold).toBe(3)
    expect(metrics.low_stock[0].available_quantity).toBe(2)
  })
})
