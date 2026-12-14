import { afterEach, describe, expect, it, vi } from "vitest";
import type { NotificationTypes } from "@medusajs/framework/types";
import { LuxeResendNotificationProviderService } from "../src/modules/luxe-resend/service";
import {
  discreetEmailTemplateNames,
  renderDiscreetEmail,
} from "../src/modules/luxe-resend/templates";

describe("Luxe transactional email templates", () => {
  it("keeps every subject discreet and free of product information", () => {
    const subjects = discreetEmailTemplateNames.map(
      (name) => renderDiscreetEmail(name, {}).subject,
    );

    expect(subjects).toEqual([
      "We’ve received your order",
      "A payment update for your order",
      "An update on your delivery",
      "We’ve received your return request",
    ]);
    expect(subjects.join(" ")).not.toMatch(/bra|lingerie|product/i);
  });

  it("escapes customer and order values in HTML while retaining readable text", () => {
    const email = renderDiscreetEmail("order-placed", {
      order_number: "<script>alert(1)</script>",
    });

    expect(email.text).toContain("<script>alert(1)</script>");
    expect(email.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(email.html).not.toContain("<script>");
  });

  it("sends only the configured discreet content through Resend", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ id: "email_test_123" }), { status: 200 }),
      );
    vi.stubGlobal("fetch", fetch);
    const logger = { error: vi.fn() };
    const service = new LuxeResendNotificationProviderService(
      { logger } as never,
      { api_key: "test_api_key", from: "verified@example.test" },
    );

    const result = await service.send({
      to: "customer@example.test",
      channel: "email",
      template: "order-placed",
      data: { order_number: "1024", product_name: "Sensitive Product" },
    } as NotificationTypes.ProviderSendNotificationDTO);

    expect(result.id).toBe("email_test_123");
    expect(fetch).toHaveBeenCalledWith(
      "https://api.resend.com/emails",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer test_api_key",
        }),
      }),
    );
    const body = JSON.parse(fetch.mock.calls[0][1].body as string) as {
      subject: string;
      text: string;
      html: string;
    };
    expect(body.subject).toBe("We’ve received your order");
    expect(body.text).toContain("1024");
    expect(JSON.stringify(body)).not.toContain("Sensitive Product");
  });

  it("rejects incomplete sender configuration", () => {
    expect(() =>
      LuxeResendNotificationProviderService.validateOptions({
        api_key: "test_api_key",
      }),
    ).toThrow("verified sender address");
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});
