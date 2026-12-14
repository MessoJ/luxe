import { defineRouteConfig } from "@medusajs/admin-sdk"
import {
  Badge,
  Button,
  Container,
  Heading,
  Input,
  Textarea,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import {
  formatKes,
  formatNairobiTime,
  LuxeEmptyState,
  LuxePageHeader,
} from "../../components/luxe-admin-ui"
import { sdk } from "../../lib/sdk"

type CampaignSummary = {
  source: string
  campaign: string
  orders: number
  revenue_kes: number
  spend_kes: number
  roas: number | null
}

type AdSpendEntry = {
  id: string
  campaign_date: string
  source: string
  campaign: string
  spend_kes: number
  notes: string | null
}

type ConversionLog = {
  id: string
  event_id: string
  platform: "meta" | "tiktok"
  event_name: string
  order_id: string
  status: "sent" | "skipped_unconfigured" | "failed"
  dispatched_at: string
}

const MarketingReportsPage = () => {
  const queryClient = useQueryClient()
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [source, setSource] = useState("meta")
  const [campaign, setCampaign] = useState("")
  const [spendKes, setSpendKes] = useState("")
  const [notes, setNotes] = useState("")
  const [csvText, setCsvText] = useState("")

  const reportQuery = useQuery({
    queryKey: ["luxe-marketing-campaigns"],
    queryFn: () =>
      sdk.client.fetch<{
        campaigns: CampaignSummary[]
        ad_spend_entries: AdSpendEntry[]
        conversion_logs: ConversionLog[]
      }>("/admin/marketing/campaigns"),
  })

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ["luxe-marketing-campaigns"] })

  const addSpend = useMutation({
    mutationFn: () =>
      sdk.client.fetch("/admin/marketing/ad-spend", {
        method: "POST",
        body: {
          campaign_date: date,
          source: source.trim(),
          campaign: campaign.trim(),
          spend_kes: Number(spendKes),
          notes: notes.trim() || null,
        },
      }),
    onSuccess: async () => {
      setCampaign("")
      setSpendKes("")
      setNotes("")
      await refresh()
    },
  })

  const uploadCsv = useMutation({
    mutationFn: () =>
      sdk.client.fetch("/admin/marketing/ad-spend", {
        method: "POST",
        body: { csv: csvText },
      }),
    onSuccess: async () => {
      setCsvText("")
      await refresh()
    },
  })

  const deleteSpend = useMutation({
    mutationFn: (id: string) =>
      sdk.client.fetch(`/admin/marketing/ad-spend/${encodeURIComponent(id)}`, {
        method: "DELETE",
      }),
    onSuccess: refresh,
  })

  const handleFileUpload = (file: File | undefined) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCsvText(reader.result)
      }
    }
    reader.readAsText(file)
  }

  return (
    <Container className="divide-y p-0 pb-24 sm:pb-6">
      <LuxePageHeader
        title="Campaigns & ROAS"
        description="See how much revenue each ad platform and campaign brought in, enter ad spend manually or from CSV, and verify conversion deduplication."
        actions={
          <Button
            size="small"
            variant="secondary"
            onClick={() => void reportQuery.refetch()}
          >
            Refresh
          </Button>
        }
      />

      {reportQuery.isLoading && (
        <p className="p-6 text-sm text-ui-fg-subtle">
          Loading campaign report…
        </p>
      )}
      {reportQuery.isError && (
        <p className="p-6 text-sm text-ui-fg-error" role="alert">
          Could not load campaign report: {reportQuery.error.message}
        </p>
      )}

      {reportQuery.data && (
        <div className="min-w-0 space-y-6 p-4 sm:p-6">
          <section className="min-w-0" aria-label="Orders and revenue by source">
            <Heading level="h2" className="text-base">
              Orders &amp; revenue by source
            </Heading>
            {reportQuery.data.campaigns.length === 0 ? (
              <LuxeEmptyState
                title="No campaign attribution recorded yet"
                description="Orders placed from links with ?utm_source=... and consented tracking appear here automatically."
              />
            ) : (
              <div className="mt-3 w-full max-w-full overflow-x-auto rounded-lg border border-ui-border-base">
                <table className="w-full min-w-[540px] text-left text-sm">
                  <thead className="bg-ui-bg-subtle text-xs text-ui-fg-subtle">
                    <tr>
                      <th className="px-4 py-3 font-medium">Source</th>
                      <th className="px-4 py-3 font-medium">Campaign</th>
                      <th className="px-4 py-3 font-medium">Orders</th>
                      <th className="px-4 py-3 font-medium">Revenue</th>
                      <th className="px-4 py-3 font-medium">Ad spend</th>
                      <th className="px-4 py-3 font-medium">ROAS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ui-border-base">
                    {reportQuery.data.campaigns.map((row) => (
                      <tr
                        key={`${row.source}-${row.campaign}`}
                        data-testid="campaign-report-row"
                      >
                        <td className="px-4 py-3 font-medium">{row.source}</td>
                        <td className="px-4 py-3 text-ui-fg-subtle">
                          {row.campaign}
                        </td>
                        <td className="px-4 py-3">{row.orders}</td>
                        <td className="px-4 py-3">
                          {formatKes(row.revenue_kes)}
                        </td>
                        <td className="px-4 py-3">
                          {formatKes(row.spend_kes)}
                        </td>
                        <td className="px-4 py-3">
                          {row.roas !== null ? `${row.roas}x` : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <div className="grid min-w-0 gap-6 lg:grid-cols-2">
            <Container className="min-w-0 space-y-4 p-4 sm:p-5">
              <Heading level="h2" className="text-base">
                Log ad spend manually
              </Heading>
              <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-xs font-medium">
                  <span>Date</span>
                  <Input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </label>
                <label className="space-y-1 text-xs font-medium">
                  <span>Source</span>
                  <Input
                    value={source}
                    onChange={(e) => setSource(e.target.value)}
                    placeholder="meta, tiktok, google"
                  />
                </label>
                <label className="space-y-1 text-xs font-medium">
                  <span>Campaign name</span>
                  <Input
                    value={campaign}
                    onChange={(e) => setCampaign(e.target.value)}
                    placeholder="seamless_launch"
                  />
                </label>
                <label className="space-y-1 text-xs font-medium">
                  <span>Spend (KES)</span>
                  <Input
                    type="number"
                    min={0}
                    value={spendKes}
                    onChange={(e) => setSpendKes(e.target.value)}
                    placeholder="2500"
                  />
                </label>
                <label className="space-y-1 text-xs font-medium sm:col-span-2">
                  <span>Notes (optional)</span>
                  <Input
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Instagram Stories Nairobi"
                  />
                </label>
              </div>
              {addSpend.isError && (
                <p className="text-xs text-ui-fg-error" role="alert">
                  {addSpend.error.message}
                </p>
              )}
              <Button
                disabled={
                  !source.trim() ||
                  !campaign.trim() ||
                  spendKes === "" ||
                  addSpend.isPending
                }
                isLoading={addSpend.isPending}
                onClick={() => addSpend.mutate()}
              >
                Save ad spend
              </Button>
            </Container>

            <Container className="min-w-0 space-y-4 p-4 sm:p-5">
              <div>
                <Heading level="h2" className="text-base">
                  Import ad spend CSV
                </Heading>
                <p className="mt-0.5 text-xs text-ui-fg-subtle">
                  Columns: <code>campaign_date,source,campaign,spend_kes,notes</code>
                </p>
              </div>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => handleFileUpload(e.target.files?.[0])}
                className="block w-full max-w-full text-xs text-ui-fg-subtle"
              />
              <Textarea
                rows={4}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder={
                  "campaign_date,source,campaign,spend_kes,notes\n2026-12-08,meta,seamless_launch,3000,IG ads"
                }
              />
              {uploadCsv.isError && (
                <p className="text-xs text-ui-fg-error" role="alert">
                  {uploadCsv.error.message}
                </p>
              )}
              <Button
                disabled={!csvText.trim() || uploadCsv.isPending}
                isLoading={uploadCsv.isPending}
                onClick={() => uploadCsv.mutate()}
              >
                Import CSV rows
              </Button>
            </Container>
          </div>

          {reportQuery.data.ad_spend_entries.length > 0 && (
            <section className="space-y-3">
              <Heading level="h2" className="text-base">
                Recent ad spend entries
              </Heading>
              <div className="divide-y rounded-lg border border-ui-border-base">
                {reportQuery.data.ad_spend_entries.slice(0, 15).map((entry) => (
                  <div
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
                  >
                    <div>
                      <span className="font-medium">
                        {entry.campaign_date} · {entry.source} / {entry.campaign}
                      </span>
                      {entry.notes ? (
                        <span className="ml-2 text-ui-fg-subtle">
                          ({entry.notes})
                        </span>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-medium">
                        {formatKes(entry.spend_kes)}
                      </span>
                      <Button
                        size="small"
                        variant="secondary"
                        onClick={() => deleteSpend.mutate(entry.id)}
                      >
                        Remove
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {reportQuery.data.conversion_logs.length > 0 && (
            <section className="min-w-0 space-y-3">
              <Heading level="h2" className="text-base">
                Recent server conversion deduplication log
              </Heading>
              <div className="w-full max-w-full overflow-x-auto rounded-lg border border-ui-border-base">
                <table className="w-full min-w-[520px] text-left text-xs">
                  <thead className="bg-ui-bg-subtle text-ui-fg-subtle">
                    <tr>
                      <th className="px-4 py-2 font-medium">When</th>
                      <th className="px-4 py-2 font-medium">Platform</th>
                      <th className="px-4 py-2 font-medium">Shared event ID</th>
                      <th className="px-4 py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ui-border-base">
                    {reportQuery.data.conversion_logs.map((log) => (
                      <tr key={log.id}>
                        <td className="px-4 py-2 text-ui-fg-subtle">
                          {formatNairobiTime(log.dispatched_at)}
                        </td>
                        <td className="px-4 py-2 font-medium">{log.platform}</td>
                        <td className="px-4 py-2 font-mono">{log.event_id}</td>
                        <td className="px-4 py-2">
                          <Badge
                            color={
                              log.status === "sent"
                                ? "green"
                                : log.status === "failed"
                                  ? "red"
                                  : "grey"
                            }
                          >
                            {log.status === "skipped_unconfigured"
                              ? "Waiting for token"
                              : log.status}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Campaigns & ROAS",
  rank: 7,
  permissions: "marketing_report:read",
})

export default MarketingReportsPage
