import { defineRouteConfig } from "@medusajs/admin-sdk";
import { Badge, Button, Container, Input } from "@medusajs/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { sdk } from "../../lib/sdk";
import {
  CUSTOMER_CARE_TABS,
  LuxeEmptyState,
  LuxePageHeader,
  LuxeSectionTabs,
} from "../../components/luxe-admin-ui";

type ReviewStatus = "pending" | "approved" | "hidden" | "rejected";
type Review = {
  id: string;
  product_id: string;
  order_id: string;
  customer_id: string;
  rating: number;
  fit_feedback: string | null;
  review_text: string | null;
  status: ReviewStatus;
  verified_purchase: boolean;
  moderation_reason: string | null;
  created_at: string;
};

const PAGE_SIZE = 50;

const LuxeReviewsPage = () => {
  const queryClient = useQueryClient();
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [offset, setOffset] = useState(0);
  const reviewsQuery = useQuery({
    queryKey: ["luxe-reviews", offset],
    queryFn: async () => {
      const response = await sdk.client.fetch<{
        reviews: Review[];
        count: number;
      }>(`/admin/reviews?limit=${PAGE_SIZE}&offset=${offset}`);
      return response;
    },
  });
  const moderateReview = useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: Exclude<ReviewStatus, "pending">;
    }) =>
      sdk.client.fetch<{ review: Review }>(
        "/admin/reviews/" + encodeURIComponent(id),
        {
          method: "POST",
          body: {
            status,
            ...(status === "hidden" || status === "rejected"
              ? { moderation_reason: reasons[id]?.trim() }
              : {}),
          },
        },
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["luxe-reviews"] });
    },
  });
  const reviews = reviewsQuery.data?.reviews ?? [];
  const count = reviewsQuery.data?.count ?? 0;

  return (
    <Container className="divide-y p-0 pb-24 sm:pb-6">
      <LuxePageHeader
        title="Review moderation"
        description="Approve verified customer reviews to display them on product pages, or hide/reject with a short internal note."
        badges={
          <div className="flex flex-wrap gap-2">
            <Badge color="orange">
              {reviews.filter((review) => review.status === "pending").length}{" "}
              pending
            </Badge>
            <Badge color="grey">{count} total reviews</Badge>
          </div>
        }
      />
      <LuxeSectionTabs label="Customer care views" items={CUSTOMER_CARE_TABS} />

      {reviewsQuery.isLoading && <p className="p-6">Loading reviews…</p>}
      {reviewsQuery.isError && (
        <p className="p-6 text-ui-fg-error" role="alert">
          Could not load reviews: {reviewsQuery.error.message}
        </p>
      )}
      {moderateReview.isError && (
        <p className="px-6 py-3 text-ui-fg-error" role="alert">
          Could not update review: {moderateReview.error.message}
        </p>
      )}
      {reviewsQuery.isSuccess && reviews.length === 0 && (
        <LuxeEmptyState
          title="No customer reviews yet."
          description="Verified shopper fit feedback and ratings will arrive here for approval before appearing on the storefront."
        />
      )}
      {reviewsQuery.isSuccess && reviews.length > 0 && (
        <div className="divide-y">
          {reviews.map((review) => (
            <article
              key={review.id}
              className="space-y-4 p-5"
              data-testid="luxe-review"
            >
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="font-medium">{review.rating} / 5</h2>
                <Badge>{review.status}</Badge>
                <Badge color={review.verified_purchase ? "green" : "grey"}>
                  {review.verified_purchase
                    ? "Verified purchase"
                    : "Unverified"}
                </Badge>
                {review.fit_feedback && (
                  <Badge>{review.fit_feedback.replaceAll("_", " ")}</Badge>
                )}
              </div>
              <dl className="grid gap-2 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-ui-fg-subtle">Product</dt>
                  <dd>{review.product_id}</dd>
                </div>
                <div>
                  <dt className="text-ui-fg-subtle">Order</dt>
                  <dd>{review.order_id}</dd>
                </div>
                <div>
                  <dt className="text-ui-fg-subtle">Customer</dt>
                  <dd>{review.customer_id}</dd>
                </div>
              </dl>
              <p className="whitespace-pre-wrap text-sm">
                {review.review_text || "No written comment."}
              </p>
              {review.moderation_reason && (
                <p className="text-sm text-ui-fg-subtle">
                  Previous moderation note: {review.moderation_reason}
                </p>
              )}
              {review.status === "pending" && (
                <div className="space-y-3">
                  <label className="block max-w-xl space-y-1.5">
                    <span className="text-sm font-medium">
                      Reason for hiding or rejecting
                    </span>
                    <Input
                      value={reasons[review.id] ?? ""}
                      onChange={(event) =>
                        setReasons((current) => ({
                          ...current,
                          [review.id]: event.target.value,
                        }))
                      }
                    />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="small"
                      disabled={moderateReview.isPending}
                      isLoading={moderateReview.isPending}
                      onClick={() =>
                        moderateReview.mutate({
                          id: review.id,
                          status: "approved",
                        })
                      }
                    >
                      Approve
                    </Button>
                    <Button
                      size="small"
                      variant="secondary"
                      disabled={
                        !reasons[review.id]?.trim() || moderateReview.isPending
                      }
                      onClick={() =>
                        moderateReview.mutate({
                          id: review.id,
                          status: "hidden",
                        })
                      }
                    >
                      Hide
                    </Button>
                    <Button
                      size="small"
                      variant="danger"
                      disabled={
                        !reasons[review.id]?.trim() || moderateReview.isPending
                      }
                      onClick={() =>
                        moderateReview.mutate({
                          id: review.id,
                          status: "rejected",
                        })
                      }
                    >
                      Reject
                    </Button>
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
      {reviewsQuery.isSuccess && count > PAGE_SIZE && (
        <div className="flex items-center justify-between px-6 py-4">
          <p className="text-sm text-ui-fg-subtle">
            Showing {offset + 1}–{Math.min(offset + reviews.length, count)} of{" "}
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

export const config = defineRouteConfig({ label: "Customer care", rank: 5 });

export default LuxeReviewsPage;
