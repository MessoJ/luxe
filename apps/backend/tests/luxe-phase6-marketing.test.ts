import { describe, expect, it } from "vitest"
import {
  isWithinActiveWindow,
  sortContentBlocks,
} from "../src/modules/luxe-content-blocks/schedule"
import {
  buildSanitizedServerPurchasePayloads,
  parseAdSpendCsv,
} from "../src/modules/luxe-marketing/tracking"
import { permissionIsGranted, SYSTEM_ROLE_DEFAULTS } from "../src/modules/luxe-admin-access/permissions"
import { permissionForAdminRequest } from "../src/modules/luxe-admin-access/route-policy"

describe("Phase 6 content blocks & schedule helpers", () => {
  it("shows published content blocks only inside their [starts_at, ends_at] window", () => {
    const now = new Date("2026-12-08T12:00:00Z")
    expect(
      isWithinActiveWindow(
        {
          status: "published",
          starts_at: "2026-12-08T10:00:00Z",
          ends_at: "2026-12-08T14:00:00Z",
        },
        "published",
        now,
      ),
    ).toBe(true)

    expect(
      isWithinActiveWindow(
        {
          status: "draft",
          starts_at: "2026-12-08T10:00:00Z",
          ends_at: "2026-12-08T14:00:00Z",
        },
        "published",
        now,
      ),
    ).toBe(false)

    expect(
      isWithinActiveWindow(
        {
          status: "published",
          starts_at: "2026-12-08T13:00:00Z",
          ends_at: "2026-12-08T16:00:00Z",
        },
        "published",
        now,
      ),
    ).toBe(false)

    expect(
      isWithinActiveWindow(
        {
          status: "published",
          starts_at: "2026-12-08T08:00:00Z",
          ends_at: "2026-12-08T11:59:59Z",
        },
        "published",
        now,
      ),
    ).toBe(false)
  })

  it("sorts blocks by ascending position", () => {
    const sorted = sortContentBlocks([
      { id: "b", position: 2 },
      { id: "a", position: 0 },
      { id: "c", position: 1 },
    ])
    expect(sorted.map((b) => b.id)).toEqual(["a", "c", "b"])
  })
})

describe("Phase 6 marketing privacy & CSV attribution helpers", () => {
  it("builds Meta & TikTok Purchase payloads using product IDs and categories without lingerie names or PII", () => {
    const { metaPayload, tiktokPayload } = buildSanitizedServerPurchasePayloads({
      order_id: "order_123",
      event_id: "evt-shared-uuid-1",
      event_time_sec: 1796726400,
      currency: "kes",
      value_kes: 2550,
      items: [
        { product_id: "prod_bra_01", category: "Bras", quantity: 1 },
        { product_id: "prod_panty_01", category: "Panties", quantity: 2 },
      ],
      attribution: {
        utm_source: "meta",
        utm_campaign: "holiday_launch",
        fbclid: "fb.click.1",
        ttclid: "tt.click.1",
      },
    })

    const serialized = JSON.stringify({ metaPayload, tiktokPayload })
    expect(serialized).not.toContain("@")
    expect(serialized).not.toContain("Wireless")
    expect(serialized).not.toContain("Lace")
    expect(metaPayload.data[0].event_id).toBe("evt-shared-uuid-1")
    expect(metaPayload.data[0].custom_data.content_ids).toEqual([
      "prod_bra_01",
      "prod_panty_01",
    ])
    expect(metaPayload.data[0].custom_data.content_category).toBe("Bras, Panties")
    expect(tiktokPayload.data[0].event_id).toBe("evt-shared-uuid-1")
    expect(tiktokPayload.data[0].user?.ttclid).toBe("tt.click.1")
  })

  it("parses CSV ad spend rows and rejects negative or malformed entries", () => {
    const rows = parseAdSpendCsv(
      [
        "campaign_date,source,campaign,spend_kes,notes",
        "2026-12-08,Meta,seamless_launch,4500,IG stories",
        '2026-12-07,tiktok,"holiday_push",2000,"Video test"',
      ].join("\n"),
    )
    expect(rows).toEqual([
      {
        campaign_date: "2026-12-08",
        source: "meta",
        campaign: "seamless_launch",
        spend_kes: 4500,
        notes: "IG stories",
      },
      {
        campaign_date: "2026-12-07",
        source: "tiktok",
        campaign: "holiday_push",
        spend_kes: 2000,
        notes: "Video test",
      },
    ])

    expect(() =>
      parseAdSpendCsv("2026-12-08,meta,test,-100"),
    ).toThrow(/Invalid CSV row/)
  })

  it("keeps Marketing Settings and Dashboard restricted while allowing Staff content-block access", () => {
    const staff = SYSTEM_ROLE_DEFAULTS.find((role) => role.slug === "staff")!
      .permission_keys

    expect(
      permissionForAdminRequest("POST", "/admin/content-blocks/reorder"),
    ).toBe("content_block:update")
    expect(
      permissionForAdminRequest("POST", "/admin/marketing/settings"),
    ).toBe("marketing_settings:manage")
    expect(
      permissionForAdminRequest("GET", "/admin/analytics/dashboard"),
    ).toBe("dashboard:read")

    expect(permissionIsGranted(staff, "content_block:update")).toBe(true)
    expect(permissionIsGranted(staff, "marketing_settings:manage")).toBe(false)
    expect(permissionIsGranted(staff, "dashboard:read")).toBe(false)
  })
})
