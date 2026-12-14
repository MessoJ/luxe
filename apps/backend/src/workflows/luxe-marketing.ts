import type { MedusaContainer } from "@medusajs/framework/types"
import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  LUXE_MARKETING_MODULE,
  MARKETING_SETTINGS_KEY,
} from "../modules/luxe-marketing/constants"
import type LuxeMarketingService from "../modules/luxe-marketing/service"
import {
  buildSanitizedServerPurchasePayloads,
  resolveEffectiveMarketingConfig,
  type MarketingRuntimeConfig,
  type ParsedAdSpendRow,
  type SanitizedPurchaseInput,
} from "../modules/luxe-marketing/tracking"
import { revalidateStorefrontContentBlocks } from "./luxe-content-blocks"

type MarketingSettingRow = Awaited<
  ReturnType<LuxeMarketingService["listMarketingSettings"]>
>[number]

type AdSpendRow = Awaited<
  ReturnType<LuxeMarketingService["retrieveAdSpendEntry"]>
>

export type SaveMarketingSettingsInput = Partial<MarketingRuntimeConfig> & {
  updated_by?: string | null
  clear_meta_capi_token?: boolean
  clear_tiktok_events_token?: boolean
}

const saveMarketingSettingsStep = createStep<
  SaveMarketingSettingsInput,
  MarketingSettingRow,
  { createdId?: string; previous?: MarketingSettingRow }
>(
  "save-luxe-marketing-settings",
  async (input, { container }: { container: MedusaContainer }) => {
    const service =
      container.resolve<LuxeMarketingService>(LUXE_MARKETING_MODULE)
    const existing = (
      await service.listMarketingSettings({ key: MARKETING_SETTINGS_KEY })
    )[0]

    const normalizeOptional = (
      nextValue: string | null | undefined,
      prevValue: string | null | undefined,
    ) => {
      if (nextValue === undefined) return prevValue ?? null
      if (nextValue === null) return null
      const trimmed = nextValue.trim()
      return trimmed.length ? trimmed : null
    }

    const nextPayload = {
      meta_pixel_id: normalizeOptional(
        input.meta_pixel_id,
        existing?.meta_pixel_id,
      ),
      meta_capi_token: input.clear_meta_capi_token
        ? null
        : normalizeOptional(input.meta_capi_token, existing?.meta_capi_token),
      tiktok_pixel_id: normalizeOptional(
        input.tiktok_pixel_id,
        existing?.tiktok_pixel_id,
      ),
      tiktok_events_token: input.clear_tiktok_events_token
        ? null
        : normalizeOptional(
            input.tiktok_events_token,
            existing?.tiktok_events_token,
          ),
      ga4_measurement_id: normalizeOptional(
        input.ga4_measurement_id,
        existing?.ga4_measurement_id,
      ),
      google_ads_conversion_id: normalizeOptional(
        input.google_ads_conversion_id,
        existing?.google_ads_conversion_id,
      ),
      google_ads_conversion_label: normalizeOptional(
        input.google_ads_conversion_label,
        existing?.google_ads_conversion_label,
      ),
      intimate_apparel_policy_confirmed:
        input.intimate_apparel_policy_confirmed ??
        existing?.intimate_apparel_policy_confirmed ??
        false,
      updated_by: input.updated_by ?? existing?.updated_by ?? null,
    }

    if (existing) {
      const updated = await service.updateMarketingSettings({
        id: existing.id,
        ...nextPayload,
      })
      await revalidateStorefrontContentBlocks(["marketing-config", "storefront"])
      return new StepResponse(updated, { previous: existing })
    }

    const created = await service.createMarketingSettings({
      key: MARKETING_SETTINGS_KEY,
      ...nextPayload,
    })
    await revalidateStorefrontContentBlocks(["marketing-config", "storefront"])
    return new StepResponse(created, { createdId: created.id })
  },
  async (compensation, { container }: { container: MedusaContainer }) => {
    if (!compensation) return
    const service =
      container.resolve<LuxeMarketingService>(LUXE_MARKETING_MODULE)
    if (compensation.createdId) {
      await service.deleteMarketingSettings(compensation.createdId)
    } else if (compensation.previous) {
      const p = compensation.previous
      await service.updateMarketingSettings({
        id: p.id,
        meta_pixel_id: p.meta_pixel_id,
        meta_capi_token: p.meta_capi_token,
        tiktok_pixel_id: p.tiktok_pixel_id,
        tiktok_events_token: p.tiktok_events_token,
        ga4_measurement_id: p.ga4_measurement_id,
        google_ads_conversion_id: p.google_ads_conversion_id,
        google_ads_conversion_label: p.google_ads_conversion_label,
        intimate_apparel_policy_confirmed:
          p.intimate_apparel_policy_confirmed,
        updated_by: p.updated_by,
      })
    }
  },
)

const addAdSpendEntriesStep = createStep<
  { entries: ParsedAdSpendRow[] },
  AdSpendRow[],
  string[]
>(
  "add-luxe-ad-spend-entries",
  async ({ entries }, { container }: { container: MedusaContainer }) => {
    if (!entries.length) {
      return new StepResponse([], [])
    }
    const service =
      container.resolve<LuxeMarketingService>(LUXE_MARKETING_MODULE)
    const created = await service.createAdSpendEntries(entries)
    return new StepResponse(
      created,
      created.map((row) => row.id),
    )
  },
  async (createdIds, { container }: { container: MedusaContainer }) => {
    if (!createdIds?.length) return
    const service =
      container.resolve<LuxeMarketingService>(LUXE_MARKETING_MODULE)
    await service.deleteAdSpendEntries(createdIds)
  },
)

const deleteAdSpendEntryStep = createStep<
  { id: string },
  { deleted_id: string },
  AdSpendRow
>(
  "delete-luxe-ad-spend-entry",
  async ({ id }, { container }: { container: MedusaContainer }) => {
    const service =
      container.resolve<LuxeMarketingService>(LUXE_MARKETING_MODULE)
    const existing = await service.retrieveAdSpendEntry(id)
    await service.deleteAdSpendEntries(id)
    return new StepResponse({ deleted_id: id }, existing)
  },
  async (previous, { container }: { container: MedusaContainer }) => {
    if (!previous) return
    const service =
      container.resolve<LuxeMarketingService>(LUXE_MARKETING_MODULE)
    await service.createAdSpendEntries({
      campaign_date: previous.campaign_date,
      source: previous.source,
      campaign: previous.campaign,
      spend_kes: previous.spend_kes,
      notes: previous.notes,
    })
  },
)

type DispatchResult = {
  event_id: string
  meta_status: "sent" | "skipped_unconfigured" | "failed" | "deduplicated"
  tiktok_status: "sent" | "skipped_unconfigured" | "failed" | "deduplicated"
}

const dispatchPurchaseConversionStep = createStep<
  SanitizedPurchaseInput,
  DispatchResult,
  never
>(
  "dispatch-luxe-purchase-conversion",
  async (input, { container }: { container: MedusaContainer }) => {
    const service =
      container.resolve<LuxeMarketingService>(LUXE_MARKETING_MODULE)
    const stored = (
      await service.listMarketingSettings({ key: MARKETING_SETTINGS_KEY })
    )[0]
    const config = resolveEffectiveMarketingConfig(stored)
    const { metaPayload, tiktokPayload, summary } =
      buildSanitizedServerPurchasePayloads(input)

    const existingLogs = await service.listConversionDispatchLogs({
      event_id: input.event_id,
    })
    const seenPlatforms = new Set(existingLogs.map((log) => log.platform))

    let metaStatus: DispatchResult["meta_status"] = "deduplicated"
    if (!seenPlatforms.has("meta")) {
      if (config.meta_pixel_id && config.meta_capi_token) {
        try {
          const response = await fetch(
            `https://graph.facebook.com/v21.0/${encodeURIComponent(config.meta_pixel_id)}/events?access_token=${encodeURIComponent(config.meta_capi_token)}`,
            {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify(metaPayload),
            },
          )
          metaStatus = response.ok ? "sent" : "failed"
          await service.createConversionDispatchLogs({
            event_id: input.event_id,
            platform: "meta",
            event_name: "Purchase",
            order_id: input.order_id,
            status: metaStatus,
            response_code: response.status,
            payload_summary: summary,
            dispatched_at: new Date(),
          })
        } catch {
          metaStatus = "failed"
          await service.createConversionDispatchLogs({
            event_id: input.event_id,
            platform: "meta",
            event_name: "Purchase",
            order_id: input.order_id,
            status: "failed",
            response_code: null,
            payload_summary: summary,
            dispatched_at: new Date(),
          })
        }
      } else {
        metaStatus = "skipped_unconfigured"
        await service.createConversionDispatchLogs({
          event_id: input.event_id,
          platform: "meta",
          event_name: "Purchase",
          order_id: input.order_id,
          status: "skipped_unconfigured",
          response_code: null,
          payload_summary: summary,
          dispatched_at: new Date(),
        })
      }
    }

    let tiktokStatus: DispatchResult["tiktok_status"] = "deduplicated"
    if (!seenPlatforms.has("tiktok")) {
      if (config.tiktok_pixel_id && config.tiktok_events_token) {
        const ttPayload = {
          ...tiktokPayload,
          event_source_id: config.tiktok_pixel_id,
        }
        try {
          const response = await fetch(
            "https://business-api.tiktok.com/open_api/v1.3/event/track/",
            {
              method: "POST",
              headers: {
                "content-type": "application/json",
                "Access-Token": config.tiktok_events_token,
              },
              body: JSON.stringify(ttPayload),
            },
          )
          tiktokStatus = response.ok ? "sent" : "failed"
          await service.createConversionDispatchLogs({
            event_id: input.event_id,
            platform: "tiktok",
            event_name: "Purchase",
            order_id: input.order_id,
            status: tiktokStatus,
            response_code: response.status,
            payload_summary: summary,
            dispatched_at: new Date(),
          })
        } catch {
          tiktokStatus = "failed"
          await service.createConversionDispatchLogs({
            event_id: input.event_id,
            platform: "tiktok",
            event_name: "Purchase",
            order_id: input.order_id,
            status: "failed",
            response_code: null,
            payload_summary: summary,
            dispatched_at: new Date(),
          })
        }
      } else {
        tiktokStatus = "skipped_unconfigured"
        await service.createConversionDispatchLogs({
          event_id: input.event_id,
          platform: "tiktok",
          event_name: "Purchase",
          order_id: input.order_id,
          status: "skipped_unconfigured",
          response_code: null,
          payload_summary: summary,
          dispatched_at: new Date(),
        })
      }
    }

    return new StepResponse({
      event_id: input.event_id,
      meta_status: metaStatus,
      tiktok_status: tiktokStatus,
    })
  },
)

export const saveMarketingSettingsWorkflow = createWorkflow(
  "save-luxe-marketing-settings",
  function (input: SaveMarketingSettingsInput) {
    const settings = saveMarketingSettingsStep(input)
    return new WorkflowResponse({ settings })
  },
)

export const addAdSpendEntriesWorkflow = createWorkflow(
  "add-luxe-ad-spend-entries",
  function (input: { entries: ParsedAdSpendRow[] }) {
    const entries = addAdSpendEntriesStep(input)
    return new WorkflowResponse({ entries })
  },
)

export const deleteAdSpendEntryWorkflow = createWorkflow(
  "delete-luxe-ad-spend-entry",
  function (input: { id: string }) {
    const deleted = deleteAdSpendEntryStep(input)
    return new WorkflowResponse(deleted)
  },
)

export const dispatchPurchaseConversionWorkflow = createWorkflow(
  "dispatch-luxe-purchase-conversion",
  function (input: SanitizedPurchaseInput) {
    const result = dispatchPurchaseConversionStep(input)
    return new WorkflowResponse(result)
  },
)
