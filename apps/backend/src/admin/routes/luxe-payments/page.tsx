import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Badge, Button, Container } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { sdk } from "../../lib/sdk"
import {
  LuxePageHeader,
  LuxeSectionTabs,
  ORDERS_WORKSPACE_TABS,
} from "../../components/luxe-admin-ui"

type PaymentSession = {
  id: string
  provider_id: string
  status: string
  amount: number | string
  currency_code: string
  created_at: string
  updated_at: string
}

type PaymentSessionsResponse = { payment_sessions: PaymentSession[] }
type ReconcileResponse = {
  payment_session: PaymentSession
  payment_id: string | null
}

const providerNames: Record<string, string> = {
  "pp_luxe-daraja_daraja": "M-Pesa",
  "pp_luxe-paystack_paystack": "Card",
}

const formatAmount = (amount: number | string, currency: string) =>
  new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(Number(amount))

const formatDate = (value: string) =>
  new Intl.DateTimeFormat("en-KE", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value))

const LuxePaymentsPage = () => {
  const queryClient = useQueryClient()
  const sessionsQuery = useQuery({
    queryKey: ["luxe-admin-payment-sessions"],
    queryFn: () =>
      sdk.client.fetch<PaymentSessionsResponse>("/admin/luxe-payments"),
  })
  const reconcileMutation = useMutation({
    mutationFn: (sessionId: string) =>
      sdk.client.fetch<ReconcileResponse>(
        `/admin/luxe-payments/${encodeURIComponent(sessionId)}/reconcile`,
        { method: "POST", body: {} },
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["luxe-admin-payment-sessions"],
      })
    },
  })

  const sessions = sessionsQuery.data?.payment_sessions ?? []
  const pendingCount = sessions.filter((session) =>
    ["pending", "pending_authorization"].includes(session.status),
  ).length
  const failedCount = sessions.filter(
    (session) => session.status === "error",
  ).length

  return (
    <Container className="divide-y p-0 pb-24 sm:pb-6">
      <LuxePageHeader
        title="Payments"
        description="Review card and M-Pesa payment activity in plain status labels and recheck pending transactions in one click."
        badges={
          <div className="flex gap-2" aria-label="Payment summary">
            <Badge color={pendingCount ? "orange" : "green"}>
              {pendingCount} pending
            </Badge>
            <Badge color={failedCount ? "red" : "grey"}>
              {failedCount} failed
            </Badge>
          </div>
        }
      />
      <LuxeSectionTabs label="Orders and dispatch views" items={ORDERS_WORKSPACE_TABS} />

      {sessionsQuery.isError && (
        <div
          className="flex items-center justify-between gap-4 px-6 py-5"
          role="alert"
        >
          <p>Could not load payment activity: {sessionsQuery.error.message}</p>
          <Button variant="secondary" onClick={() => sessionsQuery.refetch()}>
            Try again
          </Button>
        </div>
      )}

      {reconcileMutation.isError && (
        <p className="px-6 py-3 text-ui-fg-error" role="alert">
          Could not check payment status: {reconcileMutation.error.message}
        </p>
      )}

      <div className="divide-y md:hidden">
        {sessions.map((session) => {
          const canReconcile = ["pending", "pending_authorization"].includes(
            session.status,
          )

          return (
            <article
              className="space-y-3 px-6 py-4"
              data-session-id={session.id}
              data-testid="luxe-payment-session-mobile"
              key={session.id}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium">
                    {providerNames[session.provider_id] ?? "Payment"}
                  </p>
                  <p className="mt-1 text-ui-fg-subtle">
                    {formatAmount(session.amount, session.currency_code)}
                  </p>
                </div>
                <Badge
                  color={
                    session.status === "error"
                      ? "red"
                      : canReconcile
                        ? "orange"
                        : "green"
                  }
                >
                  {session.status.replaceAll("_", " ")}
                </Badge>
              </div>
              <p className="text-sm text-ui-fg-subtle">
                Created {formatDate(session.created_at)}
              </p>
              <p
                className="truncate font-mono text-xs text-ui-fg-subtle"
                title={session.id}
              >
                {session.id}
              </p>
              {canReconcile && (
                <Button
                  className="w-full"
                  size="large"
                  variant="secondary"
                  isLoading={
                    reconcileMutation.isPending &&
                    reconcileMutation.variables === session.id
                  }
                  disabled={reconcileMutation.isPending}
                  onClick={() => reconcileMutation.mutate(session.id)}
                >
                  Check status
                </Button>
              )}
            </article>
          )
        })}
      </div>

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-ui-bg-subtle text-ui-fg-subtle">
            <tr>
              <th className="px-6 py-3 font-medium">Method</th>
              <th className="px-6 py-3 font-medium">Amount</th>
              <th className="px-6 py-3 font-medium">Status</th>
              <th className="px-6 py-3 font-medium">Created</th>
              <th className="px-6 py-3 font-medium">Session</th>
              <th className="px-6 py-3 text-right font-medium">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ui-border-base">
            {sessions.map((session) => {
              const canReconcile = [
                "pending",
                "pending_authorization",
              ].includes(session.status)

              return (
                <tr key={session.id}>
                  <td className="px-6 py-4 font-medium">
                    {providerNames[session.provider_id] ?? "Payment"}
                  </td>
                  <td className="px-6 py-4">
                    {formatAmount(session.amount, session.currency_code)}
                  </td>
                  <td className="px-6 py-4">
                    <Badge
                      color={
                        session.status === "error"
                          ? "red"
                          : canReconcile
                            ? "orange"
                            : "green"
                      }
                    >
                      {session.status.replaceAll("_", " ")}
                    </Badge>
                  </td>
                  <td className="px-6 py-4">
                    {formatDate(session.created_at)}
                  </td>
                  <td className="px-6 py-4 font-mono text-xs">{session.id}</td>
                  <td className="px-6 py-4 text-right">
                    {canReconcile ? (
                      <Button
                        size="small"
                        variant="secondary"
                        isLoading={
                          reconcileMutation.isPending &&
                          reconcileMutation.variables === session.id
                        }
                        disabled={reconcileMutation.isPending}
                        onClick={() => reconcileMutation.mutate(session.id)}
                      >
                        Check status
                      </Button>
                    ) : (
                      <span className="text-ui-fg-subtle">No action</span>
                    )}
                  </td>
                </tr>
              )
            })}
            {!sessionsQuery.isLoading && sessions.length === 0 && (
              <tr>
                <td
                  className="px-6 py-12 text-center text-ui-fg-subtle"
                  colSpan={6}
                >
                  No card or M-Pesa payment sessions yet.
                </td>
              </tr>
            )}
            {sessionsQuery.isLoading && (
              <tr>
                <td
                  className="px-6 py-12 text-center text-ui-fg-subtle"
                  colSpan={6}
                >
                  Loading payment activity…
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Luxe payments",
  rank: 4,
})

export default LuxePaymentsPage
