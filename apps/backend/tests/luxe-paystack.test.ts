import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import LuxePaystackProviderService, {
  toSubunits,
} from "../src/modules/luxe-paystack/service";
import { verifyPaystackWebhookSignature } from "../src/modules/luxe-paystack/webhook";

describe("Paystack KES amount conversion", () => {
  it.each([
    [2500, 250000],
    [4157.5, 415750],
    ["0.01", 1],
    ["4.05", 405],
    ["1200.0000000000", 120000],
    [{ value: "1200", precision: 20 }, 120000],
  ])("converts %s KES to %i subunits", (amount, expected) => {
    expect(toSubunits(amount)).toBe(expected);
  });

  it.each(["0", "-1", "1.001", "1e3", "not-a-number", "9007199254740991"])(
    "rejects invalid or unsupported amount %s",
    (amount) => {
      expect(() => toSubunits(amount)).toThrow(
        "Paystack requires a positive KES amount with at most two decimal places.",
      );
    },
  );
});

describe("Paystack refunds", () => {
  const sessionData = {
    reference: "luxe-test-reference",
    amount_subunits: 215000,
    currency_code: "KES" as const,
  };
  const refundReference = "ref_test_refund_01";
  const transaction = {
    status: true,
    data: {
      reference: sessionData.reference,
      amount: sessionData.amount_subunits,
      currency: sessionData.currency_code,
      status: "success",
    },
  };
  const refund = {
    reference: refundReference,
    amount: sessionData.amount_subunits,
    currency: sessionData.currency_code,
    status: "pending",
  };

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses the Medusa idempotency key and verifies the queued refund", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(transaction)))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: true, data: refund })),
      );
    vi.stubGlobal("fetch", fetchMock);
    const provider = new LuxePaystackProviderService(
      {},
      {
        publicKey: "pk_test_example",
        secretKey: "sk_test_example",
      },
    );

    const result = await provider.refundPayment({
      amount: 2150,
      data: sessionData,
      context: { idempotency_key: refundReference },
    });

    expect(result.data).toMatchObject({ refund });
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual({
      transaction: sessionData.reference,
      amount: sessionData.amount_subunits,
      reference: refundReference,
    });
  });

  it("retrieves a previously queued refund when Paystack reports a duplicate", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(transaction)))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: false,
            message: `A refund with reference ${refundReference} already exists`,
          }),
          { status: 409 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: true, data: [refund] })),
      );
    vi.stubGlobal("fetch", fetchMock);
    const provider = new LuxePaystackProviderService(
      {},
      {
        publicKey: "pk_test_example",
        secretKey: "sk_test_example",
      },
    );

    const result = await provider.refundPayment({
      amount: 2150,
      data: sessionData,
      context: { idempotency_key: refundReference },
    });

    expect(result.data).toMatchObject({ refund });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[2][0]).toContain(
      `/refund?reference=${refundReference}`,
    );
  });

  it("rejects a Paystack refund with a mismatched amount", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(transaction)))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: true,
            data: { ...refund, amount: sessionData.amount_subunits - 100 },
          }),
        ),
      );
    vi.stubGlobal("fetch", fetchMock);
    const provider = new LuxePaystackProviderService(
      {},
      {
        publicKey: "pk_test_example",
        secretKey: "sk_test_example",
      },
    );

    await expect(
      provider.refundPayment({
        amount: 2150,
        data: sessionData,
        context: { idempotency_key: refundReference },
      }),
    ).rejects.toThrow(
      "The Paystack refund does not match the payment refund request.",
    );
  });
});

describe("Paystack webhook signatures", () => {
  const rawBody = '{"event":"charge.success","data":{}}';
  const apiSecret = "sk_test_example";

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("verifies the legacy signature using the raw request body", () => {
    const signature = createHmac("sha512", apiSecret)
      .update(rawBody)
      .digest("hex");

    expect(
      verifyPaystackWebhookSignature(
        rawBody,
        { "X-Paystack-Signature": signature },
        apiSecret,
      ),
    ).toBe(true);
    expect(
      verifyPaystackWebhookSignature(
        `${rawBody} `,
        { "x-paystack-signature": signature },
        apiSecret,
      ),
    ).toBe(false);
  });

  it("rejects the separate signing-secret header", () => {
    expect(
      verifyPaystackWebhookSignature(
        rawBody,
        { "paystack-signature": "t=1800000000,v1=whk_test_key:signature" },
        apiSecret,
      ),
    ).toBe(false);
  });

  it("rejects malformed or mismatched signatures", () => {
    expect(
      verifyPaystackWebhookSignature(
        rawBody,
        { "x-paystack-signature": "invalid" },
        apiSecret,
      ),
    ).toBe(false);
    expect(
      verifyPaystackWebhookSignature(
        rawBody,
        { "x-paystack-signature": "a".repeat(128) },
        apiSecret,
      ),
    ).toBe(false);
  });
});

describe("Paystack webhook payment verification", () => {
  const secretKey = "sk_test_example";
  const sessionId = "payses_test";
  const reference = "luxe-test-reference";
  const amountSubunits = 215000;
  const charge = {
    reference,
    amount: amountSubunits,
    currency: "KES",
    status: "success",
    metadata: {
      provider: "luxe-paystack",
      session_id: sessionId,
      amount_subunits: amountSubunits,
      currency_code: "KES",
    },
  };
  const makeWebhook = (
    data: Record<string, unknown>,
    signingKey = secretKey,
  ) => {
    const event = { event: "charge.success", data };
    const rawData = JSON.stringify(event);
    const signature = createHmac("sha512", signingKey)
      .update(rawData)
      .digest("hex");

    return {
      payload: {
        rawData,
        data: event,
        headers: { "x-paystack-signature": signature },
      } as Parameters<
        LuxePaystackProviderService["getWebhookActionAndData"]
      >[0],
    };
  };

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("surfaces Paystack API error messages without masking the HTTP status", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ message: "Invalid currency" }), {
          status: 400,
        }),
      ),
    );
    const provider = new LuxePaystackProviderService(
      {},
      {
        publicKey: "pk_test_example",
        secretKey,
      },
    );

    await expect(
      provider.initiatePayment({
        amount: 2150,
        currency_code: "KES",
        data: {
          cart_id: "cart_test",
          callback_url: "https://store.example.com/api/paystack-return",
          email: "customer@example.com",
          session_id: sessionId,
        },
      }),
    ).rejects.toThrow(
      "Paystack request failed with HTTP 400: Invalid currency",
    );
  });

  it("accepts only a signature-verified transaction with matching amount and currency", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          status: true,
          data: {
            reference,
            amount: amountSubunits,
            currency: "KES",
            status: "success",
          },
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const provider = new LuxePaystackProviderService(
      {},
      {
        publicKey: "pk_test_example",
        secretKey,
      },
    );

    const result = await provider.getWebhookActionAndData(
      makeWebhook(charge).payload,
    );

    expect(result).toEqual({
      action: "captured",
      data: { session_id: sessionId, amount: "2150.00" },
    });
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0][0]).toContain(
      `/transaction/verify/${reference}`,
    );
  });

  it("rejects an invalid signature before contacting Paystack", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const provider = new LuxePaystackProviderService(
      {},
      {
        publicKey: "pk_test_example",
        secretKey,
      },
    );
    const webhook = makeWebhook(charge);
    webhook.payload.headers["x-paystack-signature"] = "0".repeat(128);

    await expect(
      provider.getWebhookActionAndData(webhook.payload),
    ).rejects.toThrow("Paystack webhook signature is invalid.");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects webhook amount or currency mismatches before creating an order", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const provider = new LuxePaystackProviderService(
      {},
      {
        publicKey: "pk_test_example",
        secretKey,
      },
    );

    await expect(
      provider.getWebhookActionAndData(
        makeWebhook({ ...charge, amount: amountSubunits + 100 }).payload,
      ),
    ).rejects.toThrow(
      "Paystack webhook transaction does not match its payment session.",
    );
    await expect(
      provider.getWebhookActionAndData(
        makeWebhook({ ...charge, currency: "USD" }).payload,
      ),
    ).rejects.toThrow(
      "Paystack webhook transaction does not match its payment session.",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects a Paystack verification response with a mismatched amount", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            status: true,
            data: {
              reference,
              amount: amountSubunits + 100,
              currency: "KES",
              status: "success",
            },
          }),
          { status: 200 },
        ),
      ),
    );
    const provider = new LuxePaystackProviderService(
      {},
      {
        publicKey: "pk_test_example",
        secretKey,
      },
    );

    await expect(
      provider.getWebhookActionAndData(makeWebhook(charge).payload),
    ).rejects.toThrow(
      "The Paystack transaction does not match the payment session.",
    );
  });

  it("does not produce a successful action for failed events", async () => {
    const event = { event: "charge.failed", data: charge };
    const rawData = JSON.stringify(event);
    const signature = createHmac("sha512", secretKey)
      .update(rawData)
      .digest("hex");
    const provider = new LuxePaystackProviderService(
      {},
      {
        publicKey: "pk_test_example",
        secretKey,
      },
    );

    const result = await provider.getWebhookActionAndData({
      rawData,
      data: event,
      headers: { "x-paystack-signature": signature },
    } as Parameters<LuxePaystackProviderService["getWebhookActionAndData"]>[0]);

    expect(result).toEqual({ action: "not_supported" });
  });
});
