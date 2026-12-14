import { defineRouteConfig } from "@medusajs/admin-sdk";
import { Badge, Container } from "@medusajs/ui";
import { useState } from "react";
import {
  CUSTOMER_CARE_TABS,
  LuxePageHeader,
  LuxeSectionTabs,
} from "../../components/luxe-admin-ui";
import { renderDiscreetEmail } from "../../../modules/luxe-resend/templates";

const previews = [
  {
    id: "order-placed",
    name: "Order received",
    data: { order_number: "{{order_number}}" },
  },
  {
    id: "payment-update",
    name: "Payment update",
    data: {
      order_number: "{{order_number}}",
      payment_status: "{{payment_status}}",
    },
  },
  {
    id: "delivery-update",
    name: "Delivery update",
    data: {
      order_number: "{{order_number}}",
      delivery_stage: "{{delivery_stage}}",
      estimated_delivery: "{{estimated_delivery}}",
    },
  },
  {
    id: "return-received",
    name: "Return request received",
    data: { order_number: "{{order_number}}" },
  },
] as const;

const EmailPreviewsPage = () => {
  const [selectedId, setSelectedId] = useState<(typeof previews)[number]["id"]>(
    previews[0].id,
  );
  const selected =
    previews.find((preview) => preview.id === selectedId) ?? previews[0];
  const rendered = renderDiscreetEmail(selected.id, selected.data);

  return (
    <Container className="divide-y p-0 pb-24 sm:pb-6">
      <LuxePageHeader
        title="Email previews"
        description="Discreet previews for order, payment, delivery, and return updates. Product names are kept out of subject lines."
        badges={<Badge color="orange">Drafts</Badge>}
      />
      <LuxeSectionTabs label="Customer care views" items={CUSTOMER_CARE_TABS} />

      <div className="grid gap-6 p-6 lg:grid-cols-[minmax(14rem,0.65fr)_minmax(0,1.35fr)]">
        <nav aria-label="Email templates" className="space-y-2">
          {previews.map((preview) => (
            <button
              key={preview.id}
              type="button"
              onClick={() => setSelectedId(preview.id)}
              aria-current={selected.id === preview.id ? "page" : undefined}
              className={
                "w-full rounded-lg border p-3 text-left text-sm " +
                (selected.id === preview.id
                  ? "border-ui-border-interactive bg-ui-bg-subtle font-medium"
                  : "border-ui-border-base")
              }
            >
              {preview.name}
            </button>
          ))}
        </nav>

        <section
          aria-label={selected.name + " preview"}
          className="overflow-hidden rounded-xl border border-ui-border-base"
          data-testid="luxe-email-preview"
        >
          <div className="border-b border-ui-border-base bg-ui-bg-subtle px-5 py-3 text-sm">
            <span className="font-medium">Subject</span>
            <p className="mt-1">{rendered.subject}</p>
          </div>
          <pre className="whitespace-pre-wrap px-5 py-6 font-sans text-sm leading-6">
            {rendered.text}
          </pre>
        </section>
      </div>

      <p className="px-6 py-4 text-sm text-ui-fg-subtle" role="note">
        These are previews. Order, return, and delivery emails use the configured
        Resend sender; payment updates are not connected to a payment event yet.
      </p>
    </Container>
  );
};

export const config = defineRouteConfig({
  label: "Email previews",
  rank: 10,
});

export default EmailPreviewsPage;
