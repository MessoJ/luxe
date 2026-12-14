/// <reference types="jest" />

import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import type { MedusaContainer } from "@medusajs/framework"
import {
  ContainerRegistrationKeys,
  generateJwtToken,
  Modules,
} from "@medusajs/framework/utils"
import {
  createApiKeysWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
} from "@medusajs/medusa/core-flows"
import type LuxeAdminAccessService from "../../src/modules/luxe-admin-access/service"
import { seedSystemRoles } from "../../src/modules/luxe-admin-access/lib/seed-system-roles"
import { LUXE_MARKETING_MODULE } from "../../src/modules/luxe-marketing/constants"
import type LuxeMarketingService from "../../src/modules/luxe-marketing/service"
import { dispatchPurchaseConversionWorkflow } from "../../src/workflows/luxe-marketing"

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let ownerHeaders: Record<string, string>
    let staffHeaders: Record<string, string>
    let storeHeaders: Record<string, string>

    beforeAll(async () => {
      const container = getContainer() as MedusaContainer
      const users = container.resolve(Modules.USER)
      const auth = container.resolve(Modules.AUTH)
      const access = container.resolve("luxeAdminAccess") as LuxeAdminAccessService
      await seedSystemRoles(access)

      const secret = process.env.JWT_SECRET
      if (!secret) throw new Error("JWT_SECRET is required.")
      const roles = await access.listAdminRoles({})
      const roleBySlug = new Map(roles.map((r) => [r.slug, r]))

      const makeAdmin = async (slug: string) => {
        const email = `phase6-http-${slug}@test.local`
        const user = await users.createUsers({ email })
        const identity = await auth.createAuthIdentities({
          provider_identities: [
            {
              provider: "emailpass",
              entity_id: email,
              provider_metadata: { password: "local-test-password" },
            },
          ],
          app_metadata: { user_id: user.id },
        })
        await access.createAdminUserRoles({
          user_id: user.id,
          role_id: roleBySlug.get(slug)!.id,
          assigned_by: user.id,
        })
        return {
          authorization: `Bearer ${generateJwtToken(
            {
              actor_id: user.id,
              actor_type: "user",
              auth_identity_id: identity.id,
            },
            { secret, expiresIn: "1d" },
          )}`,
        }
      }

      ;[ownerHeaders, staffHeaders] = await Promise.all([
        makeAdmin("owner"),
        makeAdmin("staff"),
      ])

      const { data: salesChannels } = await container
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({ entity: "sales_channel", fields: ["id"] })
      const salesChannelId = salesChannels[0]?.id
      if (!salesChannelId) throw new Error("Missing sales channel.")
      const {
        result: [apiKey],
      } = await createApiKeysWorkflow(container).run({
        input: {
          api_keys: [
            {
              title: "Phase 6 test store key",
              type: "publishable",
              created_by: "integration-test",
            },
          ],
        },
      })
      await linkSalesChannelsToApiKeyWorkflow(container).run({
        input: { id: apiKey.id, add: [salesChannelId] },
      })
      storeHeaders = { "x-publishable-api-key": apiKey.token! }
    })

    it("enforces scheduled content blocks, consent persistence, and owner-only marketing settings", async () => {
      const now = Date.now()
      const activeCreate = await api.post(
        "/admin/content-blocks",
        {
          slot: "promo_banner",
          title: "Scheduled Silk Edit",
          body: "Enjoy 10% off silk sets tonight",
          status: "published",
          starts_at: new Date(now - 60_000).toISOString(),
          ends_at: new Date(now + 600_000).toISOString(),
        },
        { headers: staffHeaders },
      )
      expect(activeCreate.status).toBe(201)
      const blockId = activeCreate.data.content_block.id as string

      const futureCreate = await api.post(
        "/admin/content-blocks",
        {
          slot: "promo_banner",
          title: "Future Banner",
          body: "Should stay hidden until start time",
          status: "published",
          starts_at: new Date(now + 3_600_000).toISOString(),
          ends_at: new Date(now + 7_200_000).toISOString(),
        },
        { headers: staffHeaders },
      )
      expect(futureCreate.status).toBe(201)

      const storeBlocks = await api.get("/store/content-blocks", {
        headers: storeHeaders,
      })
      expect(storeBlocks.status).toBe(200)
      const titles = storeBlocks.data.content_blocks.map(
        (b: { title: string }) => b.title,
      )
      expect(titles).toContain("Scheduled Silk Edit")
      expect(titles).not.toContain("Future Banner")

      // Move active block outside window -> disappears from store endpoint immediately
      await api.post(
        `/admin/content-blocks/${blockId}`,
        {
          starts_at: new Date(now - 7_200_000).toISOString(),
          ends_at: new Date(now - 60_000).toISOString(),
        },
        { headers: staffHeaders },
      )
      const storeAfterExpire = await api.get("/store/content-blocks", {
        headers: storeHeaders,
      })
      expect(
        storeAfterExpire.data.content_blocks.map((b: { id: string }) => b.id),
      ).not.toContain(blockId)

      // Consent record persistence
      const consentPost = await api.post(
        "/store/consent",
        {
          consent_id: "consent-e2e-visitor-1",
          analytics: true,
          advertising: false,
        },
        { headers: storeHeaders },
      )
      expect(consentPost.status).toBe(201)
      expect(consentPost.data.consent.essential).toBe(true)
      expect(consentPost.data.consent.analytics).toBe(true)
      expect(consentPost.data.consent.advertising).toBe(false)

      // Marketing settings: Owner allowed, Staff denied, tokens never returned in Store API
      const staffDenied = await api.get("/admin/marketing/settings", {
        headers: staffHeaders,
        validateStatus: () => true,
      })
      expect(staffDenied.status).toBe(403)

      const ownerSave = await api.post(
        "/admin/marketing/settings",
        {
          meta_pixel_id: "1234567890",
          meta_capi_token: "secret-capi-token-test",
          intimate_apparel_policy_confirmed: true,
        },
        { headers: ownerHeaders },
      )
      expect(ownerSave.status).toBe(200)
      expect(ownerSave.data.settings.meta_pixel_id).toBe("1234567890")
      expect(ownerSave.data.settings.meta_capi_configured).toBe(true)
      expect(JSON.stringify(ownerSave.data)).not.toContain(
        "secret-capi-token-test",
      )

      const publicMarketing = await api.get("/store/marketing/config", {
        headers: storeHeaders,
      })
      expect(publicMarketing.status).toBe(200)
      expect(publicMarketing.data.marketing.meta_pixel_id).toBe("1234567890")
      expect(JSON.stringify(publicMarketing.data)).not.toContain(
        "secret-capi-token-test",
      )
    })

    it("deduplicates server-side Purchase conversion dispatch by shared event_id and verifies dashboard DB parity", async () => {
      const container = getContainer() as MedusaContainer
      const marketing = container.resolve<LuxeMarketingService>(
        LUXE_MARKETING_MODULE,
      )
      // Clear tokens so dispatch skips external HTTP while executing idempotency ledger
      await api.post(
        "/admin/marketing/settings",
        {
          meta_pixel_id: null,
          clear_meta_capi_token: true,
          tiktok_pixel_id: null,
          clear_tiktok_events_token: true,
        },
        { headers: ownerHeaders },
      )

      const sharedEventId = "purchase-dedupe-evt-001"
      const firstRun = await dispatchPurchaseConversionWorkflow(container).run({
        input: {
          order_id: "order_dedupe_1",
          event_id: sharedEventId,
          event_time_sec: 1796726400,
          currency: "KES",
          value_kes: 2550,
          items: [{ product_id: "prod_1", category: "Bras", quantity: 1 }],
        },
      })
      expect(firstRun.result.meta_status).toBe("skipped_unconfigured")
      expect(firstRun.result.tiktok_status).toBe("skipped_unconfigured")

      const secondRun = await dispatchPurchaseConversionWorkflow(container).run({
        input: {
          order_id: "order_dedupe_1",
          event_id: sharedEventId,
          event_time_sec: 1796726400,
          currency: "KES",
          value_kes: 2550,
          items: [{ product_id: "prod_1", category: "Bras", quantity: 1 }],
        },
      })
      expect(secondRun.result.meta_status).toBe("deduplicated")
      expect(secondRun.result.tiktok_status).toBe("deduplicated")

      const logs = await marketing.listConversionDispatchLogs({
        event_id: sharedEventId,
      })
      expect(logs).toHaveLength(2)

      // Dashboard endpoint matches direct DB order count
      const dashRes = await api.get("/admin/analytics/dashboard?days=30", {
        headers: ownerHeaders,
      })
      expect(dashRes.status).toBe(200)
      const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as {
        raw: (sql: string) => Promise<{ rows: { cnt: number }[] }>
      }
      const { rows } = await pg.raw(
        `SELECT COUNT(*)::int AS cnt FROM "order" WHERE deleted_at IS NULL AND is_draft_order = false AND status::text <> 'canceled'`,
      )
      expect(dashRes.data.dashboard.summary.order_count).toBe(rows[0].cnt)
    })
  },
})
