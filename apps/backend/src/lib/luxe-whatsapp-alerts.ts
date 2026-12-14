import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { randomUUID } from "node:crypto"
import {
  DEFAULT_STOREFRONT_SETTINGS,
  StorefrontSettingsSchema,
  type StorefrontSettings,
} from "../data/luxe-storefront-settings"
import { LUXE_STOREFRONT_SETTINGS_MODULE } from "../modules/luxe-storefront-settings/constants"
import type LuxeStorefrontSettingsService from "../modules/luxe-storefront-settings/service"

export type WhatsAppAlertEventType =
  | "order_placed"
  | "payment_issue"
  | "return_requested"
  | "shipment_exception"
  | "data_deletion_request"
  | "test"

export type WhatsAppAlertSeverity = "info" | "action" | "urgent"

export type WhatsAppAlertEntry = {
  id: string
  created_at: string
  event_type: WhatsAppAlertEventType
  severity: WhatsAppAlertSeverity
  title: string
  summary: string
  next_action_label: string
  next_action_path: string
  recipient_phones: string[]
  delivery_status: "sent" | "logged_sandbox" | "failed"
  delivery_note: string
  whatsapp_message: string
  wa_me_url: string
}

const ALERT_LOG_SETTING_KEY = "whatsapp-alert-log"
const MAX_ALERT_LOG_ENTRIES = 50

export function isWhatsAppCloudConfigured(): boolean {
  return Boolean(
    process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID,
  )
}

export async function getStorefrontSettingsSafe(
  container: MedusaContainer,
): Promise<StorefrontSettings> {
  try {
    const service = container.resolve<LuxeStorefrontSettingsService>(
      LUXE_STOREFRONT_SETTINGS_MODULE,
    )
    const row = (await service.listSettings({ key: "storefront" }))[0]
    return StorefrontSettingsSchema.parse(
      row?.settings ?? DEFAULT_STOREFRONT_SETTINGS,
    )
  } catch {
    return DEFAULT_STOREFRONT_SETTINGS
  }
}

export async function listWhatsAppAlertLog(
  container: MedusaContainer,
): Promise<WhatsAppAlertEntry[]> {
  try {
    const service = container.resolve<LuxeStorefrontSettingsService>(
      LUXE_STOREFRONT_SETTINGS_MODULE,
    )
    const row = (await service.listSettings({ key: ALERT_LOG_SETTING_KEY }))[0]
    const raw = (row?.settings as { entries?: unknown } | undefined)?.entries
    return Array.isArray(raw) ? (raw as WhatsAppAlertEntry[]) : []
  } catch {
    return []
  }
}

async function appendWhatsAppAlertLog(
  container: MedusaContainer,
  entry: WhatsAppAlertEntry,
): Promise<void> {
  const service = container.resolve<LuxeStorefrontSettingsService>(
    LUXE_STOREFRONT_SETTINGS_MODULE,
  )
  const existing = (
    await service.listSettings({ key: ALERT_LOG_SETTING_KEY })
  )[0]
  const currentEntries = Array.isArray(
    (existing?.settings as { entries?: unknown } | undefined)?.entries,
  )
    ? ((existing?.settings as { entries: WhatsAppAlertEntry[] }).entries ?? [])
    : []

  const nextEntries = [entry, ...currentEntries].slice(0, MAX_ALERT_LOG_ENTRIES)

  if (existing) {
    await service.updateSettings([
      {
        selector: { id: existing.id },
        data: { settings: { entries: nextEntries } },
      },
    ])
  } else {
    await service.createSettings({
      key: ALERT_LOG_SETTING_KEY,
      settings: { entries: nextEntries },
    })
  }
}

function buildFormattedMessage(input: {
  severity: WhatsAppAlertSeverity
  title: string
  summary: string
  next_action_label: string
  next_action_path: string
}): string {
  const tag =
    input.severity === "urgent"
      ? "[URGENT]"
      : input.severity === "action"
        ? "[ACTION]"
        : "[INFO]"
  const backendOrigin = (
    process.env.BACKEND_URL || "http://localhost:9002"
  ).replace(/\/+$/, "")
  const adminDeepLink = `${backendOrigin}/app${input.next_action_path.startsWith("/") ? input.next_action_path : `/${input.next_action_path}`}`

  return [
    `Luxe & Lace Admin ${tag}`,
    input.title,
    input.summary,
    `Next action (${input.next_action_label}): ${adminDeepLink}`,
  ].join("\n")
}

export async function dispatchAdminWhatsAppAlert(
  container: MedusaContainer,
  input: {
    event_type: WhatsAppAlertEventType
    severity: WhatsAppAlertSeverity
    title: string
    summary: string
    next_action_label: string
    next_action_path: string
    force?: boolean
  },
): Promise<WhatsAppAlertEntry | null> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const settings = await getStorefrontSettingsSafe(container)
  const adminConfig = settings.whatsapp_admin_alerts

  if (!input.force) {
    if (!adminConfig?.enabled) {
      return null
    }
    if (
      input.event_type !== "test" &&
      adminConfig.triggers?.[input.event_type] === false
    ) {
      return null
    }
  }

  const phones =
    adminConfig?.recipient_phones?.length
      ? adminConfig.recipient_phones
      : ["254700123456"]

  const message = buildFormattedMessage(input)
  const primaryPhone = phones[0] ?? "254700123456"
  const waMeUrl = `https://wa.me/${primaryPhone}?text=${encodeURIComponent(message)}`

  let deliveryStatus: WhatsAppAlertEntry["delivery_status"] = "logged_sandbox"
  let deliveryNote =
    "Cloud API keys unset — logged in Admin WhatsApp Console with one-click wa.me link."

  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID

  if (accessToken && phoneNumberId) {
    try {
      const results = await Promise.all(
        phones.map(async (to) => {
          const resp = await fetch(
            `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`,
            {
              method: "POST",
              headers: {
                authorization: `Bearer ${accessToken}`,
                "content-type": "application/json",
              },
              body: JSON.stringify({
                messaging_product: "whatsapp",
                to,
                type: "text",
                text: { body: message },
              }),
            },
          )
          if (!resp.ok) {
            const errText = await resp.text().catch(() => "")
            throw new Error(`HTTP ${resp.status}: ${errText.slice(0, 140)}`)
          }
          return true
        }),
      )
      deliveryStatus = "sent"
      deliveryNote = `Dispatched via WhatsApp Cloud API to ${results.length} recipient(s).`
    } catch (error) {
      deliveryStatus = "failed"
      deliveryNote =
        error instanceof Error ? error.message : "WhatsApp Cloud API request failed."
      logger.warn(`[luxe-whatsapp-alerts] ${deliveryNote}`)
    }
  } else {
    logger.info(`[luxe-whatsapp-alerts] Sandbox alert: ${input.title}`)
  }

  const entry: WhatsAppAlertEntry = {
    id: `wa_${randomUUID().slice(0, 12)}`,
    created_at: new Date().toISOString(),
    event_type: input.event_type,
    severity: input.severity,
    title: input.title,
    summary: input.summary,
    next_action_label: input.next_action_label,
    next_action_path: input.next_action_path,
    recipient_phones: phones,
    delivery_status: deliveryStatus,
    delivery_note: deliveryNote,
    whatsapp_message: message,
    wa_me_url: waMeUrl,
  }

  await appendWhatsAppAlertLog(container, entry).catch((err: unknown) => {
    logger.warn(
      `[luxe-whatsapp-alerts] Failed writing log: ${err instanceof Error ? err.message : String(err)}`,
    )
  })

  return entry
}
