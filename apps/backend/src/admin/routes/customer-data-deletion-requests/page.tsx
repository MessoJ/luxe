import { defineRouteConfig } from "@medusajs/admin-sdk";
import { Badge, Button, Container, Input } from "@medusajs/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";
import { sdk } from "../../lib/sdk";
import {
  CUSTOMER_CARE_TABS,
  LuxeEmptyState,
  LuxePageHeader,
  LuxeSectionTabs,
} from "../../components/luxe-admin-ui";

type RequestStatus = "pending" | "in_review" | "completed" | "rejected";
type CustomerDataRequest = {
  id: string;
  customer_id: string;
  status: RequestStatus;
  resolution_note: string | null;
  created_at: string;
};
const PAGE_SIZE = 50;

const CustomerDataDeletionRequestsPage = () => {
  const queryClient = useQueryClient();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [offset, setOffset] = useState(0);
  const requestsQuery = useQuery({
    queryKey: ["luxe-customer-data-deletion-requests", offset],
    queryFn: async () => {
      const response = await sdk.client.fetch<{
        requests: CustomerDataRequest[];
        count: number;
      }>(
        `/admin/customer-data-deletion-requests?limit=${PAGE_SIZE}&offset=${offset}`,
      );
      return response;
    },
  });
  const updateRequest = useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: Exclude<RequestStatus, "pending">;
    }) =>
      sdk.client.fetch<{ request: CustomerDataRequest }>(
        "/admin/customer-data-deletion-requests/" + encodeURIComponent(id),
        {
          method: "POST",
          body: { status, resolution_note: notes[id]?.trim() ?? "" },
        },
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["luxe-customer-data-deletion-requests"],
      });
    },
  });
  const requests = requestsQuery.data?.requests ?? [];
  const count = requestsQuery.data?.count ?? 0;

  return (
    <Container className="divide-y p-0 pb-24 sm:pb-6">
      <LuxePageHeader
        title="Data deletion requests"
        description="Track customer account deletion requests and record your internal action note."
        badges={
          <div className="flex flex-wrap gap-2">
            <Badge color="orange">
              {requests.filter((request) => request.status === "pending").length}{" "}
              pending
            </Badge>
            <Badge color="grey">{count} total requests</Badge>
          </div>
        }
      />
      <LuxeSectionTabs label="Customer care views" items={CUSTOMER_CARE_TABS} />

      {requestsQuery.isLoading && <p className="p-6">Loading requests…</p>}
      {requestsQuery.isError && (
        <p className="p-6 text-ui-fg-error" role="alert">
          Could not load requests: {requestsQuery.error.message}
        </p>
      )}
      {updateRequest.isError && (
        <p className="px-6 py-3 text-ui-fg-error" role="alert">
          Could not update request: {updateRequest.error.message}
        </p>
      )}
      {requestsQuery.isSuccess && requests.length === 0 && (
        <LuxeEmptyState
          title="No customer data deletion requests."
          description="Requests submitted from customer profile pages appear here."
        />
      )}

      {requestsQuery.isSuccess && requests.length > 0 && (
        <div className="divide-y">
          {requests.map((request) => (
            <article
              key={request.id}
              className="grid gap-4 p-5 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.8fr)]"
              data-testid="luxe-deletion-request"
              data-request-id={request.id}
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="font-medium">{request.customer_id}</h2>
                  <Badge>{request.status.replaceAll("_", " ")}</Badge>
                </div>
                <p className="text-sm text-ui-fg-subtle">
                  Requested {new Date(request.created_at).toLocaleString()}
                </p>
                {request.resolution_note && (
                  <p className="text-sm">
                    Staff note: {request.resolution_note}
                  </p>
                )}
                <Button size="small" variant="secondary" asChild>
                  <Link to={"/customers/" + request.customer_id}>
                    Open customer
                  </Link>
                </Button>
              </div>
              {!["completed", "rejected"].includes(request.status) && (
                <div className="space-y-3">
                  <label className="block space-y-1.5">
                    <span className="text-sm font-medium">
                      Staff note required for each status change
                    </span>
                    <Input
                      value={notes[request.id] ?? ""}
                      onChange={(event) =>
                        setNotes((current) => ({
                          ...current,
                          [request.id]: event.target.value,
                        }))
                      }
                    />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {request.status === "pending" && (
                      <Button
                        size="small"
                        variant="secondary"
                        disabled={
                          !notes[request.id]?.trim() || updateRequest.isPending
                        }
                        isLoading={updateRequest.isPending}
                        onClick={() =>
                          updateRequest.mutate({
                            id: request.id,
                            status: "in_review",
                          })
                        }
                      >
                        Start review
                      </Button>
                    )}
                    <Button
                      size="small"
                      disabled={
                        request.status !== "in_review" ||
                        !notes[request.id]?.trim() ||
                        updateRequest.isPending
                      }
                      isLoading={updateRequest.isPending}
                      onClick={() =>
                        updateRequest.mutate({
                          id: request.id,
                          status: "completed",
                        })
                      }
                    >
                      Mark handled
                    </Button>
                    <Button
                      size="small"
                      variant="danger"
                      disabled={
                        !notes[request.id]?.trim() || updateRequest.isPending
                      }
                      onClick={() =>
                        updateRequest.mutate({
                          id: request.id,
                          status: "rejected",
                        })
                      }
                    >
                      Decline
                    </Button>
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {requestsQuery.isSuccess && count > PAGE_SIZE && (
        <div className="flex items-center justify-between px-6 py-4">
          <p className="text-sm text-ui-fg-subtle">
            Showing {offset + 1}–{Math.min(offset + requests.length, count)} of{" "}
            {count}
          </p>
          <div className="flex gap-2">
            <Button
              size="small"
              variant="secondary"
              disabled={offset === 0}
              onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
            >
              Previous
            </Button>
            <Button
              size="small"
              variant="secondary"
              disabled={offset + PAGE_SIZE >= count}
              onClick={() => setOffset(offset + PAGE_SIZE)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </Container>
  );
};

export const config = defineRouteConfig({
  label: "Data requests",
  rank: 11,
});

export default CustomerDataDeletionRequestsPage;
