import { existsSync } from "node:fs";
import { expect, test } from "@playwright/test";

for (const path of [".env", "apps/backend/.env"]) {
  if (existsSync(path)) {
    process.loadEnvFile(path);
  }
}

const backendUrl =
  process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ?? "http://127.0.0.1:9000";
const ownerEmail = process.env.LOCAL_OWNER_EMAIL;
const ownerPassword = process.env.LOCAL_OWNER_PASSWORD;

type PaymentSession = {
  id: string;
  provider_id: string;
  status: string;
  amount: number | string;
  currency_code: string;
};

test.describe("Phase 5 Luxe payment Admin", () => {
  test.beforeEach(() => {
    test.setTimeout(60_000);
  });

  test("shows provider sessions from the Admin API", async ({
    page,
    request,
  }, testInfo) => {
    if (!ownerEmail || !ownerPassword) {
      throw new Error("Local owner credentials are required for Admin E2E.");
    }

    const login = await request.post(`${backendUrl}/auth/user/emailpass`, {
      data: { email: ownerEmail, password: ownerPassword },
    });
    expect(login.ok()).toBeTruthy();
    const { token } = (await login.json()) as { token?: string };
    expect(token).toBeTruthy();

    const providersResponse = await request.get(
      `${backendUrl}/admin/payments/payment-providers`,
      { headers: { authorization: `Bearer ${token}` } },
    );
    expect(providersResponse.ok()).toBeTruthy();
    const { payment_providers: providers } =
      (await providersResponse.json()) as {
        payment_providers: { id: string }[];
      };
    expect(providers.map((provider) => provider.id)).toContain(
      "pp_luxe-daraja_daraja",
    );

    const regionsResponse = await request.get(
      `${backendUrl}/admin/regions?fields=id,name,currency_code,*payment_providers`,
      { headers: { authorization: `Bearer ${token}` } },
    );
    expect(regionsResponse.ok()).toBeTruthy();
    const { regions } = (await regionsResponse.json()) as {
      regions: {
        name: string;
        currency_code: string;
        payment_providers: { id: string }[];
      }[];
    };
    const kenyaRegion = regions.find(
      (region) => region.name === "Kenya" && region.currency_code === "kes",
    );
    expect(
      kenyaRegion?.payment_providers.map((provider) => provider.id),
    ).toContain("pp_luxe-daraja_daraja");

    const response = await request.get(`${backendUrl}/admin/luxe-payments`, {
      headers: { authorization: `Bearer ${token}` },
    });
    expect(response.ok()).toBeTruthy();
    const { payment_sessions: sessions } = (await response.json()) as {
      payment_sessions: PaymentSession[];
    };

    await page.goto(`${backendUrl}/app/login`, {
      waitUntil: "domcontentloaded",
    });
    await expect(page.getByText("Welcome to Medusa", { exact: true })).toHaveCount(0);
    await expect(page.getByLabel("Luxe & Lace")).toBeVisible();
    await page.getByRole("textbox", { name: "Email" }).fill(ownerEmail);
    await page.getByPlaceholder("Password").fill(ownerPassword);
    await page.getByRole("button", { name: "Continue with Email" }).click();
    await expect(page).not.toHaveURL(/\/app\/login(?:[/?#]|$)/, {
      timeout: 30_000,
    });
    await page.goto(`${backendUrl}/app/luxe-payments`);

    await expect(
      page.getByRole("main").getByText("Luxe & Lace", { exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "Payments" })).toBeVisible();
    await expect(
      page.getByText(
        `${sessions.filter((session) => ["pending", "pending_authorization"].includes(session.status)).length} pending`,
        { exact: true },
      ),
    ).toBeVisible();

    if (sessions.length === 0) {
      await expect(
        page.getByText("No card or M-Pesa payment sessions yet."),
      ).toBeVisible();
    } else {
      if ((page.viewportSize()?.width ?? 1440) < 768) {
        const mobileRows = page.getByTestId("luxe-payment-session-mobile");
        await expect(mobileRows).toHaveCount(sessions.length);
        const displayedIds = await mobileRows.evaluateAll((elements) =>
          elements.map((element) => element.getAttribute("data-session-id")),
        );
        expect(new Set(displayedIds)).toEqual(
          new Set(sessions.map((session) => session.id)),
        );
      } else {
        for (const session of sessions) {
          await expect(
            page.locator("table").getByText(session.id, { exact: true }),
          ).toBeVisible();
          await expect(
            page
              .locator("table")
              .getByText(
                session.provider_id === "pp_luxe-daraja_daraja"
                  ? "M-Pesa"
                  : "Card",
                { exact: true },
              )
              .first(),
          ).toBeVisible();
        }
      }
    }

    await page.screenshot({
      path: testInfo.outputPath("luxe-payments.png"),
      fullPage: true,
    });

    const returnsResponse = await request.get(
      `${backendUrl}/admin/returns?limit=50&fields=id,display_id,order_id,status,created_at,*items`,
      { headers: { authorization: `Bearer ${token}` } },
    );
    expect(returnsResponse.ok()).toBeTruthy();
    const { returns } = (await returnsResponse.json()) as {
      returns: { id: string }[];
    };

    await page.goto(`${backendUrl}/app/luxe-returns`);
    await expect(page.getByRole("heading", { name: "Returns" })).toBeVisible();
    await expect(
      page.getByText(`${returns.length} recent returns`, { exact: true }),
    ).toBeVisible();
    const returnEntries = page.getByTestId(
      (page.viewportSize()?.width ?? 1440) < 768
        ? "luxe-return-card"
        : "luxe-return-row",
    );
    if (returns.length === 0) {
      await expect(page.getByText("No customer returns yet.")).toBeVisible();
    }
    await expect(returnEntries).toHaveCount(returns.length);

    await page.screenshot({
      path: testInfo.outputPath("luxe-returns.png"),
      fullPage: true,
    });

    await page.goto(`${backendUrl}/app/email-previews`);
    await expect(
      page.getByRole("heading", { name: "Email previews" }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("navigation", { name: "Email templates" })
        .getByRole("button"),
    ).toHaveCount(4);
    await expect(page.getByTestId("luxe-email-preview")).toBeVisible();
    await expect(page.getByText(/These are previews/)).toBeVisible();

    await page.screenshot({
      path: testInfo.outputPath("luxe-email-previews.png"),
      fullPage: true,
    });

    const deletionRequestsResponse = await request.get(
      `${backendUrl}/admin/customer-data-deletion-requests`,
      { headers: { authorization: `Bearer ${token}` } },
    );
    expect(deletionRequestsResponse.ok()).toBeTruthy();
    const { requests: deletionRequests } =
      (await deletionRequestsResponse.json()) as {
        requests: { id: string; status: string }[];
      };

    await page.goto(`${backendUrl}/app/customer-data-deletion-requests`);
    await expect(
      page.getByRole("heading", { name: "Data deletion requests" }),
    ).toBeVisible();
    await expect(
      page.getByText(
        `${deletionRequests.filter((item) => item.status === "pending").length} pending`,
        { exact: true },
      ),
    ).toBeVisible();
    if (deletionRequests.length === 0) {
      await expect(
        page.getByText("No customer data deletion requests."),
      ).toBeVisible();
    }
    await expect(page.getByTestId("luxe-deletion-request")).toHaveCount(
      deletionRequests.length,
    );
    await page.screenshot({
      path: testInfo.outputPath("luxe-data-deletion-requests.png"),
      fullPage: true,
    });

    const reviewsResponse = await request.get(`${backendUrl}/admin/reviews`, {
      headers: { authorization: `Bearer ${token}` },
    });
    expect(reviewsResponse.ok()).toBeTruthy();
    const { reviews } = (await reviewsResponse.json()) as {
      reviews: { id: string; status: string }[];
    };
    await page.goto(`${backendUrl}/app/reviews`);
    await expect(
      page.getByRole("heading", { name: "Review moderation" }),
    ).toBeVisible();
    await expect(
      page.getByText(
        `${reviews.filter((review) => review.status === "pending").length} pending`,
        { exact: true },
      ),
    ).toBeVisible();
    if (reviews.length === 0) {
      await expect(page.getByText("No customer reviews yet.")).toBeVisible();
    }
    await expect(page.getByTestId("luxe-review")).toHaveCount(reviews.length);
    await page.screenshot({
      path: testInfo.outputPath("luxe-review-moderation.png"),
      fullPage: true,
    });
  });
});
