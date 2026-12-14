import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Badge, Button, Container, Prompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link } from "react-router-dom"
import { sdk } from "../../lib/sdk"
import {
  LuxeEmptyState,
  LuxePageHeader,
  LuxeSectionTabs,
  ORDERS_WORKSPACE_TABS,
} from "../../components/luxe-admin-ui"

const CONDITION_NOTE =
  "Customer confirms the item is unused and its labels are attached."
const HYGIENE_NOTE = "Customer confirms the hygiene seal is intact."

type ReturnReviewActionProps = {
  returnId: string
  status: string
  busy: boolean
  onApprove: (returnId: string) => void
  onRefuse: (returnId: string) => void
}

const ReturnReviewActions = ({
  returnId,
  status,
  busy,
  onApprove,
  onRefuse,
}: ReturnReviewActionProps) =>
  status === "requested" ? (
    <div className="flex flex-wrap gap-2">
      <Button
        size="small"
        isLoading={busy}
        disabled={busy}
        onClick={() => onApprove(returnId)}
      >
        Approve
      </Button>
      <Button
        size="small"
        variant="danger"
        disabled={busy}
        onClick={() => onRefuse(returnId)}
      >
        Refuse
      </Button>
    </div>
  ) : null

const LuxeReturnsPage = () => {
  const queryClient = useQueryClient()
  const [refusalId, setRefusalId] = useState<string | null>(null)
  const reviewMutation = useMutation({
    mutationFn: ({ returnId, approve }: { returnId: string; approve: boolean }) =>
      approve
        ? sdk.admin.return.confirmRequest(returnId, { no_notification: true })
        : sdk.admin.return.cancelRequest(returnId),
    onSuccess: async () => {
      setRefusalId(null)
      await queryClient.invalidateQueries({ queryKey: ["luxe-returns"] })
    },
  })
  const returnsQuery = useQuery({
    queryKey: ["luxe-returns"],
    queryFn: async () => {
      const response = await sdk.admin.return.list({
        limit: 50,
        order: "-created_at",
        fields:
          "id,display_id,order_id,status,created_at,items.id,items.item_id,items.quantity,items.note,items.reason_id",
      })
      return response.returns
    },
  })

  return (
    <Container className="divide-y p-0 pb-24 sm:pb-6">
      <LuxePageHeader
        title="Returns"
        description="Verify item condition and hygiene-seal statements before approving or refusing a customer return."
        badges={
          returnsQuery.data ? (
            <Badge>{returnsQuery.data.length} recent returns</Badge>
          ) : null
        }
      />
      <LuxeSectionTabs label="Orders and dispatch views" items={ORDERS_WORKSPACE_TABS} />

      {returnsQuery.isLoading && <p className="p-6">Loading returns…</p>}
      {returnsQuery.isError && (
        <p className="p-6 text-ui-fg-error" role="alert">
          Could not load returns: {returnsQuery.error.message}
        </p>
      )}
      {reviewMutation.isError && (
        <p className="px-6 py-3 text-ui-fg-error" role="alert">
          Could not update return request: {reviewMutation.error.message}
        </p>
      )}
      {returnsQuery.isSuccess && returnsQuery.data.length === 0 && (
        <LuxeEmptyState
          title="No customer returns yet."
          description="Return requests from delivered orders appear here with condition and hygiene-seal checks."
        />
      )}

      {returnsQuery.isSuccess && returnsQuery.data.length > 0 && (
        <>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-ui-bg-subtle text-ui-fg-subtle">
                <tr>
                  <th className="px-6 py-3 font-medium">Return</th>
                  <th className="px-6 py-3 font-medium">Status</th>
                  <th className="px-6 py-3 font-medium">Items</th>
                  <th className="px-6 py-3 font-medium">Condition</th>
                  <th className="px-6 py-3 font-medium">Seal statement</th>
                  <th className="px-6 py-3 font-medium">Requested</th>
                  <th className="px-6 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {returnsQuery.data.map((returnRequest) => {
                  const notes = returnRequest.items
                    .map((item) => item.note ?? "")
                    .join(" ")
                  return (
                    <tr
                      key={returnRequest.id}
                      className="border-t"
                      data-testid="luxe-return-row"
                      data-return-id={returnRequest.id}
                    >
                      <td className="px-6 py-4 font-medium">
                        #{returnRequest.display_id}
                      </td>
                      <td className="px-6 py-4">
                        <Badge>{returnRequest.status ?? "requested"}</Badge>
                      </td>
                      <td className="px-6 py-4">
                        {returnRequest.items.reduce(
                          (sum, item) => sum + item.quantity,
                          0,
                        )}
                      </td>
                      <td className="px-6 py-4">
                        {notes.includes(CONDITION_NOTE)
                          ? "Confirmed"
                          : "Not recorded"}
                      </td>
                      <td className="px-6 py-4">
                        {notes.includes(HYGIENE_NOTE)
                          ? "Confirmed"
                          : "Not recorded"}
                      </td>
                      <td className="px-6 py-4">
                        {returnRequest.created_at
                          ? new Date(returnRequest.created_at).toLocaleString()
                          : "—"}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-wrap gap-2">
                          <ReturnReviewActions
                            returnId={returnRequest.id}
                            status={returnRequest.status ?? "requested"}
                            busy={
                              reviewMutation.isPending &&
                              reviewMutation.variables?.returnId ===
                                returnRequest.id
                            }
                            onApprove={(id) =>
                              reviewMutation.mutate({ returnId: id, approve: true })
                            }
                            onRefuse={setRefusalId}
                          />
                          <Button size="small" variant="secondary" asChild>
                            <Link to={"/orders/" + returnRequest.order_id}>
                              Inspect and refund
                            </Link>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className="divide-y md:hidden">
            {returnsQuery.data.map((returnRequest) => {
              const notes = returnRequest.items
                .map((item) => item.note ?? "")
                .join(" ")
              return (
                <article
                  key={returnRequest.id}
                  className="space-y-3 p-4"
                  data-testid="luxe-return-card"
                  data-return-id={returnRequest.id}
                >
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="font-medium">
                      Return #{returnRequest.display_id}
                    </h2>
                    <Badge>{returnRequest.status ?? "requested"}</Badge>
                  </div>
                  <p className="text-sm text-ui-fg-subtle">
                    {returnRequest.items.reduce(
                      (sum, item) => sum + item.quantity,
                      0,
                    )}{" "}
                    items
                  </p>
                  <dl className="grid grid-cols-2 gap-2 text-sm">
                    <dt>Item condition</dt>
                    <dd>
                      {notes.includes(CONDITION_NOTE)
                        ? "Confirmed"
                        : "Not recorded"}
                    </dd>
                    <dt>Seal statement</dt>
                    <dd>
                      {notes.includes(HYGIENE_NOTE)
                        ? "Confirmed"
                        : "Not recorded"}
                    </dd>
                  </dl>
                  <ReturnReviewActions
                    returnId={returnRequest.id}
                    status={returnRequest.status ?? "requested"}
                    busy={
                      reviewMutation.isPending &&
                      reviewMutation.variables?.returnId === returnRequest.id
                    }
                    onApprove={(id) =>
                      reviewMutation.mutate({ returnId: id, approve: true })
                    }
                    onRefuse={setRefusalId}
                  />
                  <Button
                    size="small"
                    variant="secondary"
                    className="w-full"
                    asChild
                  >
                    <Link to={"/orders/" + returnRequest.order_id}>
                      Inspect and refund
                    </Link>
                  </Button>
                </article>
              )
            })}
          </div>
        </>
      )}

      <Prompt
        open={Boolean(refusalId)}
        onOpenChange={(open) => !open && setRefusalId(null)}
        variant="danger"
      >
        <Prompt.Content>
          <Prompt.Header>
            <Prompt.Title>Refuse this return request?</Prompt.Title>
            <Prompt.Description>
              This cancels the request. The customer would need to submit a new
              request if they remain eligible.
            </Prompt.Description>
          </Prompt.Header>
          <Prompt.Footer>
            <Prompt.Cancel>Keep request</Prompt.Cancel>
            <Prompt.Action
              onClick={() =>
                refusalId &&
                reviewMutation.mutate({ returnId: refusalId, approve: false })
              }
            >
              Refuse request
            </Prompt.Action>
          </Prompt.Footer>
        </Prompt.Content>
      </Prompt>
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Luxe returns",
  rank: 9,
})

export default LuxeReturnsPage
