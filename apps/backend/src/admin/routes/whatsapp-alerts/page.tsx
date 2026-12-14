import { defineRouteConfig } from "@medusajs/admin-sdk"
import {
  Badge,
  Button,
  Container,
  Heading,
  Input,
  Label,
  Switch,
  Textarea,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link } from "react-router-dom"
import type { StorefrontSettings } from "../../../data/luxe-storefront-settings"
import type { WhatsAppAlertEntry } from "../../../lib/luxe-whatsapp-alerts"
import {
  formatNairobiTime,
  LuxeEmptyState,
  LuxePageHeader,
} from "../../components/luxe-admin-ui"
import { sdk } from "../../lib/sdk"

type WhatsAppConsoleResponse = {
  cloud_api_configured: boolean
  whatsapp_concierge: StorefrontSettings["whatsapp_concierge"]
  whatsapp_admin_alerts: StorefrontSettings["whatsapp_admin_alerts"]
  alerts: WhatsAppAlertEntry[]
}

type FullSettingsResponse = { settings: StorefrontSettings }

const TRIGGER_ITEMS: {
  key: keyof StorefrontSettings["whatsapp_admin_alerts"]["triggers"]
  label: string
  hint: string
}[] = [
  {
    key: "order_placed",
    label: "New order placed",
    hint: "Immediate alert with order total and one-click dispatch shortcut.",
  },
  {
    key: "payment_issue",
    label: "Payment confirmed or refunded",
    hint: "Alerts team on M-Pesa / Paystack ledger movements or refunds.",
  },
  {
    key: "return_requested",
    label: "Return & hygiene inspection",
    hint: "Urgent prompt to inspect sealed intimate return requests.",
  },
  {
    key: "shipment_exception",
    label: "Courier / shipment stage update",
    hint: "Notifies ops on parcel movement across Nairobi & Kenya zones.",
  },
  {
    key: "data_deletion_request",
    label: "Customer privacy deletion request",
    hint: "Urgent compliance reminder with direct link to privacy queue.",
  },
]

const SEVERITY_COLOR: Record<
  WhatsAppAlertEntry["severity"],
  "red" | "orange" | "blue"
> = {
  urgent: "red",
  action: "orange",
  info: "blue",
}

const DELIVERY_COLOR: Record<
  WhatsAppAlertEntry["delivery_status"],
  "green" | "grey" | "red"
> = {
  sent: "green",
  logged_sandbox: "grey",
  failed: "red",
}

const WhatsAppAlertsPage = () => {
  const queryClient = useQueryClient()

  const consoleQuery = useQuery({
    queryKey: ["luxe-admin-whatsapp-alerts"],
    queryFn: () =>
      sdk.client.fetch<WhatsAppConsoleResponse>("/admin/whatsapp-alerts"),
  })

  const fullSettingsQuery = useQuery({
    queryKey: ["luxe-admin-storefront-settings"],
    queryFn: () =>
      sdk.client.fetch<FullSettingsResponse>("/admin/storefront-settings"),
  })

  const sendTestMutation = useMutation({
    mutationFn: () =>
      sdk.client.fetch<{ alert: WhatsAppAlertEntry }>(
        "/admin/whatsapp-alerts/test",
        { method: "POST" },
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["luxe-admin-whatsapp-alerts"],
      })
    },
  })

  if (consoleQuery.isLoading || fullSettingsQuery.isLoading) {
    return (
      <Container className="p-6">
        Loading WhatsApp concierge &amp; operational alerts…
      </Container>
    )
  }

  if (
    consoleQuery.isError ||
    fullSettingsQuery.isError ||
    !consoleQuery.data ||
    !fullSettingsQuery.data
  ) {
    return (
      <Container className="p-6">
        <p role="alert" className="text-sm text-ui-fg-error">
          Could not load WhatsApp settings:{" "}
          {consoleQuery.error?.message ??
            fullSettingsQuery.error?.message ??
            "Unexpected response."}
        </p>
      </Container>
    )
  }

  const { cloud_api_configured, alerts } = consoleQuery.data
  const baseSettings = fullSettingsQuery.data.settings

  return (
    <Container className="divide-y p-0 pb-24 sm:pb-6">
      <LuxePageHeader
        title="WhatsApp concierge & alerts"
        description="Control the shopper-facing floating WhatsApp helper and route urgent order, payment, return, and shipment alerts directly to your team with one-click next actions."
        badges={
          <Badge color={cloud_api_configured ? "green" : "orange"}>
            {cloud_api_configured ? "Cloud API live" : "Sandbox mode"}
          </Badge>
        }
        actions={
          <Button
            size="small"
            variant="secondary"
            isLoading={sendTestMutation.isPending}
            onClick={() => sendTestMutation.mutate()}
          >
            Send test alert
          </Button>
        }
      />

      <WhatsAppSettingsEditor
        key={fullSettingsQuery.dataUpdatedAt}
        initialSettings={baseSettings}
        onSaved={async () => {
          await Promise.all([
            queryClient.invalidateQueries({
              queryKey: ["luxe-admin-storefront-settings"],
            }),
            queryClient.invalidateQueries({
              queryKey: ["luxe-admin-whatsapp-alerts"],
            }),
          ])
        }}
      />

      <section className="space-y-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <Heading level="h2">Recent operational alerts</Heading>
            <p className="mt-1 text-xs text-ui-fg-subtle">
              Every alert includes its formatted WhatsApp dispatch text and a
              direct next-action link inside Admin.
              {!cloud_api_configured
                ? " Add WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID to send live Cloud API messages."
                : ""}
            </p>
          </div>
          <Badge color="grey">{alerts.length} recorded</Badge>
        </div>

        {alerts.length === 0 ? (
          <LuxeEmptyState
            title="No WhatsApp alerts logged yet"
            description="Click 'Send test alert' above or place an order to see formatted team alerts and next-action shortcuts appear here."
            action={
              <Button
                size="small"
                variant="secondary"
                onClick={() => sendTestMutation.mutate()}
              >
                Send test alert
              </Button>
            }
          />
        ) : (
          <div className="space-y-3">
            {alerts.map((alert) => (
              <div
                key={alert.id}
                className="flex flex-col gap-3 rounded-lg border border-ui-border-base bg-ui-bg-subtle/50 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge color={SEVERITY_COLOR[alert.severity]}>
                        {alert.severity.toUpperCase()}
                      </Badge>
                      <Badge color={DELIVERY_COLOR[alert.delivery_status]}>
                        {alert.delivery_status === "sent"
                          ? "Delivered"
                          : alert.delivery_status === "logged_sandbox"
                            ? "Logged sandbox"
                            : "Failed"}
                      </Badge>
                      <span className="text-xs text-ui-fg-subtle">
                        {formatNairobiTime(alert.created_at)}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-ui-fg-base">
                      {alert.title}
                    </p>
                    <p className="text-xs text-ui-fg-subtle">{alert.summary}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button size="small" asChild>
                      <Link to={alert.next_action_path}>
                        {alert.next_action_label}
                      </Link>
                    </Button>
                    <Button size="small" variant="secondary" asChild>
                      <a
                        href={alert.wa_me_url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Open in WhatsApp
                      </a>
                    </Button>
                  </div>
                </div>

                <pre className="whitespace-pre-wrap rounded-md border border-ui-border-base bg-ui-bg-base p-3 text-xs text-ui-fg-subtle">
                  {alert.whatsapp_message}
                </pre>
                <p className="text-[11px] text-ui-fg-subtle">
                  Recipients: {alert.recipient_phones.join(", ")} ·{" "}
                  {alert.delivery_note}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </Container>
  )
}

function WhatsAppSettingsEditor({
  initialSettings,
  onSaved,
}: {
  initialSettings: StorefrontSettings
  onSaved: () => Promise<void>
}) {
  const [conciergeEnabled, setConciergeEnabled] = useState(
    initialSettings.whatsapp_concierge?.enabled ?? true,
  )
  const [conciergePhone, setConciergePhone] = useState(
    initialSettings.whatsapp_concierge?.phone_e164 ?? "254700123456",
  )
  const [conciergeGreeting, setConciergeGreeting] = useState(
    initialSettings.whatsapp_concierge?.default_greeting ??
      "Hi Luxe & Lace, I'd like help choosing a piece.",
  )
  const [adminAlertsEnabled, setAdminAlertsEnabled] = useState(
    initialSettings.whatsapp_admin_alerts?.enabled ?? true,
  )
  const [recipientPhonesText, setRecipientPhonesText] = useState(
    (
      initialSettings.whatsapp_admin_alerts?.recipient_phones ?? [
        "254700123456",
      ]
    ).join(", "),
  )
  const [triggers, setTriggers] = useState(
    initialSettings.whatsapp_admin_alerts?.triggers ?? {
      order_placed: true,
      payment_issue: true,
      return_requested: true,
      shipment_exception: true,
      data_deletion_request: true,
    },
  )
  const [savedNotice, setSavedNotice] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const saveMutation = useMutation({
    mutationFn: () => {
      const cleanedConciergePhone = conciergePhone.replace(/[^\d]/g, "")
      const parsedRecipients = recipientPhonesText
        .split(",")
        .map((p) => p.replace(/[^\d]/g, ""))
        .filter((p) => p.length >= 7 && p.length <= 15)

      const nextSettings: StorefrontSettings = {
        ...initialSettings,
        whatsapp_concierge: {
          enabled: conciergeEnabled,
          phone_e164: cleanedConciergePhone || "254700123456",
          default_greeting:
            conciergeGreeting.trim() ||
            "Hi Luxe & Lace, I'd like help choosing a piece.",
        },
        whatsapp_admin_alerts: {
          enabled: adminAlertsEnabled,
          recipient_phones: parsedRecipients.length
            ? parsedRecipients
            : ["254700123456"],
          triggers,
        },
      }

      return sdk.client.fetch<FullSettingsResponse>(
        "/admin/storefront-settings",
        {
          method: "POST",
          body: { settings: nextSettings },
        },
      )
    },
    onSuccess: async () => {
      setErrorMessage(null)
      setSavedNotice(true)
      await onSaved()
    },
    onError: (err: unknown) => {
      setSavedNotice(false)
      setErrorMessage(
        err instanceof Error ? err.message : "Could not save WhatsApp settings.",
      )
    },
  })

  return (
    <div className="grid grid-cols-1 gap-6 p-6 lg:grid-cols-2">
      <div className="space-y-4 rounded-lg border border-ui-border-base bg-ui-bg-subtle/40 p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <Heading level="h2">Storefront floating button</Heading>
            <p className="mt-0.5 text-xs text-ui-fg-subtle">
              Appears cleanly on mobile &amp; desktop with page-aware context
              messages.
            </p>
          </div>
          <Switch
            checked={conciergeEnabled}
            onCheckedChange={(v) => {
              setSavedNotice(false)
              setConciergeEnabled(v)
            }}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="wa-concierge-phone">
            Concierge WhatsApp number (digits only, e.g. 254700123456)
          </Label>
          <Input
            id="wa-concierge-phone"
            value={conciergePhone}
            onChange={(e) => {
              setSavedNotice(false)
              setConciergePhone(e.target.value)
            }}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="wa-concierge-greeting">Default greeting text</Label>
          <Textarea
            id="wa-concierge-greeting"
            rows={2}
            value={conciergeGreeting}
            onChange={(e) => {
              setSavedNotice(false)
              setConciergeGreeting(e.target.value)
            }}
          />
        </div>
      </div>

      <div className="space-y-4 rounded-lg border border-ui-border-base bg-ui-bg-subtle/40 p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <Heading level="h2">Admin alert recipients &amp; rules</Heading>
            <p className="mt-0.5 text-xs text-ui-fg-subtle">
              Dispatch operational prompts to store managers via WhatsApp.
            </p>
          </div>
          <Switch
            checked={adminAlertsEnabled}
            onCheckedChange={(v) => {
              setSavedNotice(false)
              setAdminAlertsEnabled(v)
            }}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="wa-admin-phones">
            Admin phone numbers (comma-separated, e.g. 254700123456)
          </Label>
          <Input
            id="wa-admin-phones"
            value={recipientPhonesText}
            onChange={(e) => {
              setSavedNotice(false)
              setRecipientPhonesText(e.target.value)
            }}
          />
        </div>

        <div className="space-y-2 pt-1">
          {TRIGGER_ITEMS.map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between gap-3 rounded-md border border-ui-border-base bg-ui-bg-base px-3 py-2"
            >
              <div>
                <p className="text-xs font-medium text-ui-fg-base">
                  {item.label}
                </p>
                <p className="text-[11px] text-ui-fg-subtle">{item.hint}</p>
              </div>
              <Switch
                checked={triggers[item.key]}
                onCheckedChange={(checked) => {
                  setSavedNotice(false)
                  setTriggers((prev) => ({ ...prev, [item.key]: checked }))
                }}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 lg:col-span-2">
        <div className="text-xs">
          {errorMessage ? (
            <span role="alert" className="text-ui-fg-error">
              {errorMessage}
            </span>
          ) : savedNotice ? (
            <span className="text-ui-fg-interactive font-medium">
              WhatsApp settings saved and live on storefront.
            </span>
          ) : null}
        </div>
        <Button
          isLoading={saveMutation.isPending}
          onClick={() => saveMutation.mutate()}
        >
          Save WhatsApp configuration
        </Button>
      </div>
    </div>
  )
}

export const config = defineRouteConfig({
  label: "WhatsApp alerts",
  rank: 6,
})

export default WhatsAppAlertsPage
