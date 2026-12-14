import { defineRouteConfig } from "@medusajs/admin-sdk"
import {
  Badge,
  Button,
  Container,
  Heading,
  Input,
  Select,
  Tabs,
  Textarea,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import {
  formatNairobiTime,
  LuxeEmptyState,
  LuxePageHeader,
} from "../../components/luxe-admin-ui"
import { sdk } from "../../lib/sdk"

type ContentBlock = {
  id: string
  slot: "announcement_bar" | "homepage_hero" | "promo_banner"
  title: string
  body: string
  cta_label: string | null
  link_target: string | null
  position: number
  status: "draft" | "published"
  starts_at: string | null
  ends_at: string | null
}

type SaleSchedule = {
  id: string
  name: string
  target_type: "product" | "collection" | "promo_code"
  target_id: string
  discount_percent: number | null
  compare_at_active: boolean
  status: "draft" | "active" | "paused" | "ended"
  starts_at: string | null
  ends_at: string | null
}

const SLOT_LABELS: Record<ContentBlock["slot"], string> = {
  announcement_bar: "Top announcement bar",
  homepage_hero: "Homepage hero spotlight",
  promo_banner: "Homepage promo banner",
}

function getScheduleBadge(block: {
  status: string
  starts_at: string | null
  ends_at: string | null
}): { label: string; color: "green" | "orange" | "grey" | "red" } {
  if (block.status === "draft" || block.status === "paused") {
    return { label: "Paused draft (hidden)", color: "grey" }
  }
  if (block.status === "ended") {
    return { label: "Ended", color: "red" }
  }
  const now = Date.now()
  if (block.starts_at && now < new Date(block.starts_at).getTime()) {
    return { label: "Scheduled for later", color: "orange" }
  }
  if (block.ends_at && now > new Date(block.ends_at).getTime()) {
    return { label: "Expired", color: "red" }
  }
  return { label: "Live on website", color: "green" }
}

function toDatetimeLocalInput(iso: string | null): string {
  if (!iso) return ""
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""
  const offsetMs = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16)
}

const ContentBlocksPage = () => {
  const queryClient = useQueryClient()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [showEditor, setShowEditor] = useState(false)
  const [slot, setSlot] = useState<ContentBlock["slot"]>("promo_banner")
  const [title, setTitle] = useState("")
  const [body, setBody] = useState("")
  const [ctaLabel, setCtaLabel] = useState("Shop now")
  const [linkTarget, setLinkTarget] = useState("/store")
  const [status, setStatus] = useState<ContentBlock["status"]>("published")
  const [startsAt, setStartsAt] = useState("")
  const [endsAt, setEndsAt] = useState("")

  // Sale schedules state
  const [saleName, setSaleName] = useState("")
  const [saleTargetType, setSaleTargetType] =
    useState<SaleSchedule["target_type"]>("promo_code")
  const [saleTargetId, setSaleTargetId] = useState("")
  const [salePercent, setSalePercent] = useState("15")
  const [saleStatus, setSaleStatus] =
    useState<SaleSchedule["status"]>("active")
  const [saleStartsAt, setSaleStartsAt] = useState("")
  const [saleEndsAt, setSaleEndsAt] = useState("")

  const blocksQuery = useQuery({
    queryKey: ["luxe-admin-content-blocks"],
    queryFn: () =>
      sdk.client.fetch<{
        content_blocks: ContentBlock[]
        sale_schedules: SaleSchedule[]
      }>("/admin/content-blocks"),
  })

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ["luxe-admin-content-blocks"] })

  const clearForm = () => {
    setEditingId(null)
    setShowEditor(false)
    setSlot("promo_banner")
    setTitle("")
    setBody("")
    setCtaLabel("Shop now")
    setLinkTarget("/store")
    setStatus("published")
    setStartsAt("")
    setEndsAt("")
  }

  const startEdit = (block: ContentBlock) => {
    setEditingId(block.id)
    setShowEditor(true)
    setSlot(block.slot)
    setTitle(block.title)
    setBody(block.body)
    setCtaLabel(block.cta_label ?? "")
    setLinkTarget(block.link_target ?? "")
    setStatus(block.status)
    setStartsAt(toDatetimeLocalInput(block.starts_at))
    setEndsAt(toDatetimeLocalInput(block.ends_at))
  }

  const saveBlock = useMutation({
    mutationFn: () => {
      const payload = {
        slot,
        title: title.trim(),
        body: body.trim(),
        cta_label: ctaLabel.trim() || null,
        link_target: linkTarget.trim() || null,
        status,
        starts_at: startsAt ? new Date(startsAt).toISOString() : null,
        ends_at: endsAt ? new Date(endsAt).toISOString() : null,
      }
      return editingId
        ? sdk.client.fetch(
            `/admin/content-blocks/${encodeURIComponent(editingId)}`,
            { method: "POST", body: payload },
          )
        : sdk.client.fetch("/admin/content-blocks", {
            method: "POST",
            body: payload,
          })
    },
    onSuccess: async () => {
      clearForm()
      await refresh()
    },
  })

  const toggleStatus = useMutation({
    mutationFn: (block: ContentBlock) =>
      sdk.client.fetch(`/admin/content-blocks/${encodeURIComponent(block.id)}`, {
        method: "POST",
        body: { status: block.status === "published" ? "draft" : "published" },
      }),
    onSuccess: refresh,
  })

  const reorderMutation = useMutation({
    mutationFn: (orderedIds: string[]) =>
      sdk.client.fetch("/admin/content-blocks/reorder", {
        method: "POST",
        body: { ordered_ids: orderedIds },
      }),
    onSuccess: refresh,
  })

  const deleteBlock = useMutation({
    mutationFn: (id: string) =>
      sdk.client.fetch(`/admin/content-blocks/${encodeURIComponent(id)}`, {
        method: "DELETE",
      }),
    onSuccess: refresh,
  })

  const createSale = useMutation({
    mutationFn: () =>
      sdk.client.fetch("/admin/sale-schedules", {
        method: "POST",
        body: {
          name: saleName.trim(),
          target_type: saleTargetType,
          target_id: saleTargetId.trim(),
          discount_percent: Number(salePercent) || null,
          compare_at_active: true,
          status: saleStatus,
          starts_at: saleStartsAt ? new Date(saleStartsAt).toISOString() : null,
          ends_at: saleEndsAt ? new Date(saleEndsAt).toISOString() : null,
        },
      }),
    onSuccess: async () => {
      setSaleName("")
      setSaleTargetId("")
      setSaleStartsAt("")
      setSaleEndsAt("")
      await refresh()
    },
  })

  const deleteSale = useMutation({
    mutationFn: (id: string) =>
      sdk.client.fetch(`/admin/sale-schedules/${encodeURIComponent(id)}`, {
        method: "DELETE",
      }),
    onSuccess: refresh,
  })

  const blocks = blocksQuery.data?.content_blocks ?? []
  const schedules = blocksQuery.data?.sale_schedules ?? []

  const moveBlock = (index: number, delta: -1 | 1) => {
    const nextIndex = index + delta
    if (nextIndex < 0 || nextIndex >= blocks.length) return
    const copy = blocks.map((b) => b.id)
    const [item] = copy.splice(index, 1)
    copy.splice(nextIndex, 0, item)
    reorderMutation.mutate(copy)
  }

  return (
    <Container className="divide-y p-0 pb-24 sm:pb-6">
      <LuxePageHeader
        title="Banners & sales"
        description="Write your top announcement message, homepage promo banners, and scheduled sales — no code or developer edits required."
        actions={
          <Button
            onClick={() => {
              clearForm()
              setShowEditor(true)
            }}
          >
            New banner
          </Button>
        }
      />

      {blocksQuery.isLoading && (
        <p className="p-6 text-sm text-ui-fg-subtle">Loading banners…</p>
      )}

      {blocksQuery.isError && (
        <p className="p-6 text-sm text-ui-fg-error" role="alert">
          Could not load banners: {blocksQuery.error.message}
        </p>
      )}

      {blocksQuery.isSuccess && (
        <Tabs defaultValue="banners" className="p-6">
          <Tabs.List>
            <Tabs.Trigger value="banners">Storefront banners</Tabs.Trigger>
            <Tabs.Trigger value="sales">Scheduled sales &amp; codes</Tabs.Trigger>
          </Tabs.List>

          <Tabs.Content value="banners" className="space-y-6 pt-5">
            {showEditor && (
              <section
                aria-label="Banner editor"
                className="rounded-lg border border-ui-border-base bg-ui-bg-subtle p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Heading level="h2" className="text-base">
                      {editingId ? "Edit banner" : "Create storefront banner"}
                    </Heading>
                    <p className="mt-0.5 text-xs text-ui-fg-subtle">
                      Published banners appear automatically between the Start
                      and End times you pick.
                    </p>
                  </div>
                  <Button variant="secondary" size="small" onClick={clearForm}>
                    Close
                  </Button>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <label className="space-y-1.5 text-xs font-medium">
                    <span>Placement on website</span>
                    <Select
                      value={slot}
                      onValueChange={(value) =>
                        setSlot(value as ContentBlock["slot"])
                      }
                    >
                      <Select.Trigger>
                        <Select.Value />
                      </Select.Trigger>
                      <Select.Content>
                        <Select.Item value="announcement_bar">
                          Top announcement bar
                        </Select.Item>
                        <Select.Item value="promo_banner">
                          Homepage promo banner
                        </Select.Item>
                        <Select.Item value="homepage_hero">
                          Homepage hero spotlight
                        </Select.Item>
                      </Select.Content>
                    </Select>
                  </label>

                  <label className="space-y-1.5 text-xs font-medium">
                    <span>Visibility</span>
                    <Select
                      value={status}
                      onValueChange={(value) =>
                        setStatus(value as ContentBlock["status"])
                      }
                    >
                      <Select.Trigger>
                        <Select.Value />
                      </Select.Trigger>
                      <Select.Content>
                        <Select.Item value="published">
                          Published (show during window)
                        </Select.Item>
                        <Select.Item value="draft">
                          Draft (keep hidden)
                        </Select.Item>
                      </Select.Content>
                    </Select>
                  </label>

                  <label className="space-y-1.5 text-xs font-medium">
                    <span>Headline / Label</span>
                    <Input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Festive Satin Edit"
                    />
                  </label>

                  <label className="space-y-1.5 text-xs font-medium">
                    <span>Link destination (optional)</span>
                    <Input
                      value={linkTarget}
                      onChange={(e) => setLinkTarget(e.target.value)}
                      placeholder="/store or /categories/lingerie"
                    />
                  </label>

                  <label className="space-y-1.5 text-xs font-medium md:col-span-2">
                    <span>Message shown to shoppers</span>
                    <Textarea
                      value={body}
                      onChange={(e) => setBody(e.target.value)}
                      placeholder="Free standard delivery over KES 5,000"
                    />
                  </label>

                  <label className="space-y-1.5 text-xs font-medium">
                    <span>Button label (for promo cards)</span>
                    <Input
                      value={ctaLabel}
                      onChange={(e) => setCtaLabel(e.target.value)}
                      placeholder="Shop offer"
                    />
                  </label>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="space-y-1.5 text-xs font-medium">
                      <span>Show starting (optional)</span>
                      <Input
                        type="datetime-local"
                        value={startsAt}
                        onChange={(e) => setStartsAt(e.target.value)}
                      />
                    </label>
                    <label className="space-y-1.5 text-xs font-medium">
                      <span>Stop showing after (optional)</span>
                      <Input
                        type="datetime-local"
                        value={endsAt}
                        onChange={(e) => setEndsAt(e.target.value)}
                      />
                    </label>
                  </div>
                </div>

                <div className="mt-4 rounded-md border border-ui-border-base bg-[#140E0C] p-4 text-[#F7EFE6]">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#E5C29F]">
                    Live preview · {SLOT_LABELS[slot]}
                  </p>
                  <p className="mt-1 text-sm font-semibold">
                    {title || "Your banner headline"}
                  </p>
                  <p className="mt-0.5 text-xs text-[#CFC3B8]">
                    {body || "Your banner message will appear here."}
                  </p>
                </div>

                {saveBlock.isError && (
                  <p className="mt-3 text-xs text-ui-fg-error" role="alert">
                    Could not save banner: {saveBlock.error.message}
                  </p>
                )}

                <div className="mt-4 flex gap-2">
                  <Button
                    disabled={!title.trim() || !body.trim() || saveBlock.isPending}
                    isLoading={saveBlock.isPending}
                    onClick={() => saveBlock.mutate()}
                  >
                    {editingId ? "Save changes" : "Save banner"}
                  </Button>
                  <Button variant="secondary" onClick={clearForm}>
                    Cancel
                  </Button>
                </div>
              </section>
            )}

            {blocks.length === 0 ? (
              <LuxeEmptyState
                title="No storefront banners yet"
                description="Create an announcement bar or homepage promo banner and set when it goes live."
                action={
                  <Button
                    size="small"
                    onClick={() => {
                      clearForm()
                      setShowEditor(true)
                    }}
                  >
                    Create first banner
                  </Button>
                }
              />
            ) : (
              <div className="space-y-3">
                {blocks.map((block, index) => {
                  const statusBadge = getScheduleBadge(block)
                  return (
                    <article
                      key={block.id}
                      data-testid="admin-content-block"
                      data-block-id={block.id}
                      className="flex flex-col justify-between gap-4 rounded-lg border border-ui-border-base bg-ui-bg-base p-4 md:flex-row md:items-center"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge color="grey">{SLOT_LABELS[block.slot]}</Badge>
                          <Badge color={statusBadge.color}>
                            {statusBadge.label}
                          </Badge>
                        </div>
                        <p className="text-sm font-semibold text-ui-fg-base">
                          {block.title}
                        </p>
                        <p className="text-xs text-ui-fg-subtle">
                          {block.body}
                        </p>
                        <p className="text-xs text-ui-fg-muted">
                          Window:{" "}
                          {block.starts_at
                            ? formatNairobiTime(block.starts_at)
                            : "Immediately"}{" "}
                          →{" "}
                          {block.ends_at
                            ? formatNairobiTime(block.ends_at)
                            : "No end date"}
                        </p>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <Button
                          size="small"
                          variant="secondary"
                          disabled={index === 0 || reorderMutation.isPending}
                          onClick={() => moveBlock(index, -1)}
                        >
                          Up
                        </Button>
                        <Button
                          size="small"
                          variant="secondary"
                          disabled={
                            index === blocks.length - 1 ||
                            reorderMutation.isPending
                          }
                          onClick={() => moveBlock(index, 1)}
                        >
                          Down
                        </Button>
                        <Button
                          size="small"
                          variant="secondary"
                          onClick={() => toggleStatus.mutate(block)}
                        >
                          {block.status === "published"
                            ? "Pause"
                            : "Publish"}
                        </Button>
                        <Button
                          size="small"
                          variant="secondary"
                          onClick={() => startEdit(block)}
                        >
                          Edit
                        </Button>
                        <Button
                          size="small"
                          variant="danger"
                          onClick={() => {
                            if (window.confirm(`Delete "${block.title}"?`)) {
                              deleteBlock.mutate(block.id)
                            }
                          }}
                        >
                          Delete
                        </Button>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </Tabs.Content>

          <Tabs.Content value="sales" className="space-y-6 pt-5">
            <section className="rounded-lg border border-ui-border-base bg-ui-bg-subtle p-5">
              <Heading level="h2" className="text-base">
                Schedule a sale or promo code window
              </Heading>
              <p className="mt-0.5 text-xs text-ui-fg-subtle">
                Track active compare-at price campaigns or seasonal promo codes
                such as FESTIVE15.
              </p>

              <div className="mt-4 grid gap-4 md:grid-cols-3">
                <label className="space-y-1 text-xs font-medium">
                  <span>Campaign name</span>
                  <Input
                    value={saleName}
                    onChange={(e) => setSaleName(e.target.value)}
                    placeholder="e.g. Festive Pajamas Sale"
                  />
                </label>
                <label className="space-y-1 text-xs font-medium">
                  <span>Target type</span>
                  <Select
                    value={saleTargetType}
                    onValueChange={(v) =>
                      setSaleTargetType(v as SaleSchedule["target_type"])
                    }
                  >
                    <Select.Trigger>
                      <Select.Value />
                    </Select.Trigger>
                    <Select.Content>
                      <Select.Item value="promo_code">Promo code</Select.Item>
                      <Select.Item value="collection">Collection</Select.Item>
                      <Select.Item value="product">Single product</Select.Item>
                    </Select.Content>
                  </Select>
                </label>
                <label className="space-y-1 text-xs font-medium">
                  <span>Code or target handle</span>
                  <Input
                    value={saleTargetId}
                    onChange={(e) => setSaleTargetId(e.target.value)}
                    placeholder="FESTIVE15"
                  />
                </label>
                <label className="space-y-1 text-xs font-medium">
                  <span>Discount %</span>
                  <Input
                    type="number"
                    min={1}
                    max={90}
                    value={salePercent}
                    onChange={(e) => setSalePercent(e.target.value)}
                  />
                </label>
                <label className="space-y-1 text-xs font-medium">
                  <span>Starts at</span>
                  <Input
                    type="datetime-local"
                    value={saleStartsAt}
                    onChange={(e) => setSaleStartsAt(e.target.value)}
                  />
                </label>
                <label className="space-y-1 text-xs font-medium">
                  <span>Ends at</span>
                  <Input
                    type="datetime-local"
                    value={saleEndsAt}
                    onChange={(e) => setSaleEndsAt(e.target.value)}
                  />
                </label>
              </div>
              <div className="mt-4 flex items-center gap-3">
                <Select
                  value={saleStatus}
                  onValueChange={(v) =>
                    setSaleStatus(v as SaleSchedule["status"])
                  }
                >
                  <Select.Trigger className="w-40">
                    <Select.Value />
                  </Select.Trigger>
                  <Select.Content>
                    <Select.Item value="active">Active</Select.Item>
                    <Select.Item value="draft">Draft</Select.Item>
                    <Select.Item value="paused">Paused</Select.Item>
                  </Select.Content>
                </Select>
                <Button
                  disabled={
                    !saleName.trim() ||
                    !saleTargetId.trim() ||
                    createSale.isPending
                  }
                  isLoading={createSale.isPending}
                  onClick={() => createSale.mutate()}
                >
                  Add sale schedule
                </Button>
              </div>
            </section>

            {schedules.length === 0 ? (
              <LuxeEmptyState
                title="No scheduled sales yet"
                description="Add a compare-at sale or promo-code schedule above."
              />
            ) : (
              <div className="space-y-2">
                {schedules.map((sale) => (
                  <div
                    key={sale.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-ui-border-base p-4 text-sm"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{sale.name}</span>
                        <Badge>{sale.status}</Badge>
                        {sale.discount_percent ? (
                          <Badge color="green">
                            {sale.discount_percent}% off
                          </Badge>
                        ) : null}
                      </div>
                      <p className="mt-1 text-xs text-ui-fg-subtle">
                        {sale.target_type}: {sale.target_id} ·{" "}
                        {sale.starts_at
                          ? formatNairobiTime(sale.starts_at)
                          : "Immediate"}{" "}
                        →{" "}
                        {sale.ends_at
                          ? formatNairobiTime(sale.ends_at)
                          : "Open-ended"}
                      </p>
                    </div>
                    <Button
                      size="small"
                      variant="danger"
                      onClick={() => deleteSale.mutate(sale.id)}
                    >
                      Remove
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Tabs.Content>
        </Tabs>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Banners & sales",
  rank: 4,
  permissions: "content_block:read",
})

export default ContentBlocksPage
