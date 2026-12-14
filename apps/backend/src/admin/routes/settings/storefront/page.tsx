import { defineRouteConfig } from "@medusajs/admin-sdk"
import {
  Button,
  Container,
  Heading,
  Input,
  Label,
  Select,
  Switch,
  Textarea,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { ReactNode } from "react"
import { useState } from "react"
import type { StorefrontSettings } from "../../../../data/luxe-storefront-settings"
import { sdk } from "../../../lib/sdk"
import {
  LuxePageHeader,
  LuxeSectionTabs,
  SETTINGS_WORKSPACE_TABS,
} from "../../../components/luxe-admin-ui"

type SettingsResponse = { settings: StorefrontSettings }
type CategoriesResponse = {
  product_categories: { id: string; handle: string; name: string }[]
}

const StorefrontSettingsPage = () => {
  const queryClient = useQueryClient()
  const settingsQuery = useQuery({
    queryKey: ["luxe-admin-storefront-settings"],
    queryFn: () =>
      sdk.client.fetch<SettingsResponse>("/admin/storefront-settings"),
  })
  const categoriesQuery = useQuery({
    queryKey: ["luxe-admin-product-categories"],
    queryFn: () =>
      sdk.client.fetch<CategoriesResponse>(
        "/admin/product-categories?limit=100",
      ),
  })

  if (settingsQuery.isLoading) {
    return <Container className="p-6">Loading storefront settings…</Container>
  }
  if (settingsQuery.isError || !settingsQuery.data) {
    return (
      <Container className="p-6">
        <p role="alert">
          Could not load storefront settings:{" "}
          {settingsQuery.error?.message ?? "No settings were returned."}
        </p>
      </Container>
    )
  }

  return (
    <Container className="divide-y p-0 pb-24 sm:pb-6">
      <LuxePageHeader
        title="Storefront settings"
        description="Change shopper-facing delivery thresholds, lookbook timing, and bag suggestion rules in plain settings — no code or redeploy needed."
      />
      <LuxeSectionTabs label="Settings workspace" items={SETTINGS_WORKSPACE_TABS} />
      <SettingsEditor
        key={settingsQuery.dataUpdatedAt}
        initialSettings={settingsQuery.data.settings}
        categoryHandles={
          categoriesQuery.data?.product_categories.map((category) => ({
            handle: category.handle,
            name: category.name,
          })) ?? []
        }
        categoriesError={categoriesQuery.error?.message}
        onSaved={() =>
          queryClient.invalidateQueries({
            queryKey: ["luxe-admin-storefront-settings"],
          })
        }
      />
    </Container>
  )
}

function SettingsEditor({
  initialSettings,
  categoryHandles,
  categoriesError,
  onSaved,
}: {
  initialSettings: StorefrontSettings
  categoryHandles: { handle: string; name: string }[]
  categoriesError?: string
  onSaved: () => void
}) {
  const [settings, setSettings] = useState(initialSettings)
  const [error, setError] = useState<string>()
  const saveMutation = useMutation({
    mutationFn: () =>
      sdk.client.fetch<SettingsResponse>("/admin/storefront-settings", {
        method: "POST",
        body: { settings },
      }),
    onSuccess: () => {
      setError(undefined)
      onSaved()
    },
    onError: (cause: Error) => setError(cause.message),
  })

  const updateRule = (
    index: number,
    patch: Partial<StorefrontSettings["complete_the_look_pair_rules"][number]>,
  ) => {
    setSettings((current) => ({
      ...current,
      complete_the_look_pair_rules: current.complete_the_look_pair_rules.map(
        (rule, ruleIndex) =>
          ruleIndex === index ? { ...rule, ...patch } : rule,
      ),
    }))
  }

  return (
    <div className="space-y-8 p-6">
      <section className="space-y-4">
        <Heading level="h2">Free standard delivery</Heading>
        <p className="text-ui-fg-subtle">
          The threshold applies to the discounted, tax-inclusive item subtotal.
          Rush and Fargo Standard Upcountry remain excluded.
        </p>
        <Field label="Threshold (KES)">
          <Input
            type="number"
            min="1"
            value={settings.free_delivery_threshold.amount}
            onChange={(event) =>
              setSettings((current) => ({
                ...current,
                free_delivery_threshold: {
                  ...current.free_delivery_threshold,
                  amount: Number(event.target.value),
                },
              }))
            }
          />
        </Field>
        <Field label="Text below threshold ({amount} is replaced with the remaining amount)">
          <Input
            value={settings.delivery_progress_wording.below_threshold}
            onChange={(event) =>
              setSettings((current) => ({
                ...current,
                delivery_progress_wording: {
                  ...current.delivery_progress_wording,
                  below_threshold: event.target.value,
                },
              }))
            }
          />
        </Field>
        <Field label="Text after reaching threshold">
          <Input
            value={settings.delivery_progress_wording.reached_threshold}
            onChange={(event) =>
              setSettings((current) => ({
                ...current,
                delivery_progress_wording: {
                  ...current.delivery_progress_wording,
                  reached_threshold: event.target.value,
                },
              }))
            }
          />
        </Field>
        <div
          aria-live="polite"
          className="rounded-lg border border-ui-border-base p-3 text-ui-fg-subtle"
        >
          <p>
            Preview below threshold:{" "}
            {settings.delivery_progress_wording.below_threshold.replace(
              "{amount}",
              new Intl.NumberFormat("en-KE", {
                style: "currency",
                currency: "KES",
                maximumFractionDigits: 0,
              }).format(
                Math.max(settings.free_delivery_threshold.amount - 1, 0),
              ),
            )}
          </p>
          <p className="mt-1">
            Preview after reaching threshold:{" "}
            {settings.delivery_progress_wording.reached_threshold}
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <Heading level="h2">Lookbook</Heading>
        <div className="flex items-center gap-3">
          <Switch
            checked={settings.lookbook_autoplay.enabled}
            onCheckedChange={(enabled) =>
              setSettings((current) => ({
                ...current,
                lookbook_autoplay: {
                  ...current.lookbook_autoplay,
                  enabled,
                },
              }))
            }
          />
          <Label>Autoplay enabled</Label>
        </div>
        <Field label="Autoplay interval (milliseconds)">
          <Input
            type="number"
            min="3000"
            max="20000"
            step="500"
            value={settings.lookbook_autoplay.interval_ms}
            onChange={(event) =>
              setSettings((current) => ({
                ...current,
                lookbook_autoplay: {
                  ...current.lookbook_autoplay,
                  interval_ms: Number(event.target.value),
                },
              }))
            }
          />
        </Field>
        <Field label="Minimum number of looks before category pills appear">
          <Input
            type="number"
            min="1"
            max="50"
            value={settings.category_pill_visibility_threshold}
            onChange={(event) =>
              setSettings((current) => ({
                ...current,
                category_pill_visibility_threshold: Number(event.target.value),
              }))
            }
          />
        </Field>
        <div className="flex items-center gap-3 pt-1">
          <Switch
            checked={Boolean(settings.hero_show_captions)}
            onCheckedChange={(hero_show_captions) =>
              setSettings((current) => ({
                ...current,
                hero_show_captions,
              }))
            }
          />
          <Label>Show extended subtitle captions on hero slides</Label>
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <Heading level="h2">3D Try-On &amp; Mannequin Studio</Heading>
          <p className="mt-1 text-ui-fg-subtle">
            Control interactive 360° 3D cloth previews on product pages and Try This Look bundles.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Switch
            checked={settings.show_3d_tryon ?? true}
            onCheckedChange={(show_3d_tryon) =>
              setSettings((current) => ({
                ...current,
                show_3d_tryon,
              }))
            }
          />
          <Label>Enable interactive 360° 3D garment previews</Label>
        </div>
        <Field label="Default model skin tone">
          <Select
            value={settings.mannequin_skin_tone ?? "warm-brown"}
            onValueChange={(value) =>
              setSettings((current) => ({
                ...current,
                mannequin_skin_tone: value as StorefrontSettings["mannequin_skin_tone"],
              }))
            }
          >
            <Select.Trigger>
              <Select.Value placeholder="Choose skin tone" />
            </Select.Trigger>
            <Select.Content>
              <Select.Item value="warm-brown">Warm Brown</Select.Item>
              <Select.Item value="deep">Deep</Select.Item>
              <Select.Item value="tan">Tan</Select.Item>
              <Select.Item value="fair">Fair</Select.Item>
            </Select.Content>
          </Select>
        </Field>
      </section>

      <section className="space-y-4">
        <div>
          <Heading level="h2">Complete the look</Heading>
          <p className="mt-1 text-ui-fg-subtle">
            Pair rules use live product category handles.
          </p>
        </div>
        {categoriesError && (
          <p role="alert">
            Could not load categories: {categoriesError}. Pair rules cannot be
            edited until categories load.
          </p>
        )}
        {settings.complete_the_look_pair_rules.map((rule, index) => (
          <div
            key={`${rule.source_category_handle}-${index}`}
            className="grid gap-3 rounded-lg border border-ui-border-base p-4 md:grid-cols-[1fr_2fr_auto]"
          >
            <Field label="From category">
              <CategorySelect
                value={rule.source_category_handle}
                categories={categoryHandles}
                onChange={(value) =>
                  updateRule(index, { source_category_handle: value })
                }
              />
            </Field>
            <Field label="Suggested categories (comma-separated handles)">
              <Input
                value={rule.suggested_category_handles.join(", ")}
                onChange={(event) =>
                  updateRule(index, {
                    suggested_category_handles: event.target.value
                      .split(",")
                      .map((handle) => handle.trim())
                      .filter(Boolean),
                  })
                }
              />
            </Field>
            <Button
              variant="secondary"
              onClick={() =>
                setSettings((current) => ({
                  ...current,
                  complete_the_look_pair_rules:
                    current.complete_the_look_pair_rules.filter(
                      (_, ruleIndex) => ruleIndex !== index,
                    ),
                }))
              }
            >
              Remove
            </Button>
          </div>
        ))}
        <Button
          variant="secondary"
          disabled={categoryHandles.length === 0}
          onClick={() =>
            setSettings((current) => ({
              ...current,
              complete_the_look_pair_rules: [
                ...current.complete_the_look_pair_rules,
                {
                  source_category_handle: categoryHandles[0].handle,
                  suggested_category_handles: [],
                },
              ],
            }))
          }
        >
          Add pair rule
        </Button>
        <Field label="Maximum cart suggestions">
          <Input
            type="number"
            min="0"
            max="8"
            value={settings.cart_suggestion_limit}
            onChange={(event) =>
              setSettings((current) => ({
                ...current,
                cart_suggestion_limit: Number(event.target.value),
              }))
            }
          />
        </Field>
      </section>

      {error && <p role="alert">Could not save settings: {error}</p>}
      <div className="flex items-center gap-3 border-t border-ui-border-base pt-5">
        <Button
          isLoading={saveMutation.isPending}
          disabled={saveMutation.isPending}
          onClick={() => void saveMutation.mutateAsync()}
        >
          Save settings
        </Button>
      </div>
    </div>
  )
}

function CategorySelect({
  value,
  categories,
  onChange,
}: {
  value: string
  categories: { handle: string; name: string }[]
  onChange: (value: string) => void
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <Select.Trigger>
        <Select.Value placeholder="Choose a category" />
      </Select.Trigger>
      <Select.Content>
        {categories.map((category) => (
          <Select.Item key={category.handle} value={category.handle}>
            {category.name}
          </Select.Item>
        ))}
      </Select.Content>
    </Select>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  const id = `setting-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div id={id}>{children}</div>
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Storefront",
  rank: 2,
})

export default StorefrontSettingsPage
