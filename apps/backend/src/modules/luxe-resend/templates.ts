export type DiscreetEmailTemplateName =
  "order-placed" | "payment-update" | "delivery-update" | "return-received";

type EmailTemplate = {
  subject: string;
  paragraphs: string[];
};

const templates: Record<DiscreetEmailTemplateName, EmailTemplate> = {
  "order-placed": {
    subject: "We’ve received your order",
    paragraphs: [
      "Your order {{order_number}} is confirmed.",
      "We’ll send another update when it is ready for dispatch.",
    ],
  },
  "payment-update": {
    subject: "A payment update for your order",
    paragraphs: [
      "The payment status for order {{order_number}} is {{payment_status}}.",
      "You can view the latest details in your account.",
    ],
  },
  "delivery-update": {
    subject: "An update on your delivery",
    paragraphs: [
      "Order {{order_number}} is now {{delivery_stage}}.",
      "Estimated delivery: {{estimated_delivery}}.",
      "You can follow its progress from your account.",
    ],
  },
  "return-received": {
    subject: "We’ve received your return request",
    paragraphs: [
      "Your return request for order {{order_number}} has been received for review.",
      "We’ll update you after the returned items have been inspected.",
    ],
  },
};

function valueFor(data: Record<string, unknown>, key: string): string {
  const value = data[key];
  return typeof value === "string" || typeof value === "number"
    ? String(value)
    : "";
}

function interpolate(
  input: string,
  data: Record<string, unknown>,
  escape: (value: string) => string,
): string {
  return input.replace(/\{\{([a-z_]+)\}\}/g, (_, key: string) =>
    escape(valueFor(data, key)),
  );
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

export function renderDiscreetEmail(
  name: DiscreetEmailTemplateName,
  data: Record<string, unknown>,
): { subject: string; text: string; html: string } {
  const template = templates[name];
  const paragraphs = template.paragraphs.map((paragraph) =>
    interpolate(paragraph, data, (value) => value),
  );
  const htmlParagraphs = template.paragraphs.map((paragraph) =>
    interpolate(paragraph, data, escapeHtml),
  );

  return {
    subject: template.subject,
    text: ["Hello,", "", ...paragraphs, "", "Luxe & Lace"].join("\n"),
    html: `<!doctype html><html><body><p>Hello,</p>${htmlParagraphs
      .map((paragraph) => `<p>${paragraph}</p>`)
      .join("")}<p>Luxe &amp; Lace</p></body></html>`,
  };
}

export function isDiscreetEmailTemplateName(
  name: string,
): name is DiscreetEmailTemplateName {
  return Object.prototype.hasOwnProperty.call(templates, name);
}

export const discreetEmailTemplateNames = Object.keys(
  templates,
) as DiscreetEmailTemplateName[];
