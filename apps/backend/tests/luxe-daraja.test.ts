import { afterEach, describe, expect, it, vi } from "vitest"
import LuxeDarajaProviderService, {
  normalizeKenyanPhoneNumber,
  toKesAmount,
} from "../src/modules/luxe-daraja/service"

const options = {
  consumerKey: "consumer-key",
  consumerSecret: "consumer-secret",
  shortCode: "174379",
  passkey: "sandbox-passkey",
  callbackUrl: "https://payments.example.test",
  transactionType: "CustomerBuyGoodsOnline" as const,
  environment: "sandbox" as const,
}

const sessionData = {
  session_id: "payses_123",
  checkout_request_id: "ws_CO_123",
  merchant_request_id: "mr_123",
  account_reference: "A1B2C3",
  amount_kes: 2150,
  currency_code: "KES",
  phone_number: "254712345678",
  status: "pending",
}

describe("Daraja amount and phone validation", () => {
  it.each([[1, 1], [2150, 2150], ["1200.0", 1200]])(
    "accepts whole-KES amount %s",
    (amount, expected) => {
      expect(toKesAmount(amount as never)).toBe(expected)
    },
  )

  it.each(["0", "1.5", "-1", "1e3", "9007199254740992"])(
    "rejects invalid STK amount %s",
    (amount) => {
      expect(() => toKesAmount(amount)).toThrow(
        "M-Pesa STK Push requires a positive whole-KES amount.",
      )
    },
  )

  it("normalizes Kenyan mobile numbers and rejects unsupported numbers", () => {
    expect(normalizeKenyanPhoneNumber("0712 345 678")).toBe("254712345678")
    expect(normalizeKenyanPhoneNumber("+254 712 345 678")).toBe(
      "254712345678",
    )
    expect(() => normalizeKenyanPhoneNumber("0700 123 45")).toThrow(
      "Enter a valid Kenyan mobile number for M-Pesa.",
    )
  })
})

describe("Daraja pending authorization and callback verification", () => {
  afterEach(() => vi.unstubAllGlobals())

  it("starts an STK request and keeps the payment pending", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: "token", expires_in: 3600 })),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ResponseCode: "0",
            CheckoutRequestID: "ws_CO_123",
            MerchantRequestID: "mr_123",
          }),
        ),
      )
    vi.stubGlobal("fetch", fetch)
    const provider = new LuxeDarajaProviderService({}, options)

    const result = await provider.initiatePayment({
      amount: 2150,
      currency_code: "KES",
      data: { session_id: "payses_123", phone_number: "0712345678" },
    } as never)

    expect(result.status).toBe("pending")
    expect(result.data).toMatchObject({
      session_id: "payses_123",
      checkout_request_id: "ws_CO_123",
      amount_kes: 2150,
      phone_number: "254712345678",
      status: "pending",
    })
    const requestBody = JSON.parse(String(fetch.mock.calls[1][1]?.body)) as {
      TransactionType: string
      Amount: number
      CallBackURL: string
      AccountReference: string
    }
    expect(requestBody).toMatchObject({
      TransactionType: "CustomerBuyGoodsOnline",
      Amount: 2150,
      CallBackURL:
        "https://payments.example.test/hooks/payment/luxe-daraja_daraja?session_id=payses_123",
    })
    expect(requestBody.AccountReference).toMatch(/^[A-F0-9]{12}$/)
  })

  it("queries Safaricom before accepting a callback for the exact stored session", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: "token", expires_in: 3600 })),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ResponseCode: "0",
            ResultCode: 0,
            CheckoutRequestID: sessionData.checkout_request_id,
          }),
        ),
      )
    vi.stubGlobal("fetch", fetch)
    const provider = new LuxeDarajaProviderService({}, options)

    const result = await provider.getWebhookActionAndData({
      data: {
        Body: {
          stkCallback: {
            CheckoutRequestID: sessionData.checkout_request_id,
            ResultCode: 0,
          },
        },
        luxe_payment_session: {
          id: sessionData.session_id,
          checkout_request_id: sessionData.checkout_request_id,
          amount_kes: sessionData.amount_kes,
          currency_code: sessionData.currency_code,
        },
      },
    } as never)

    expect(result).toEqual({
      action: "captured",
      data: { session_id: "payses_123", amount: "2150" },
    })
    expect(fetch.mock.calls[1][0]).toContain("/mpesa/stkpushquery/v1/query")
    expect(fetch.mock.calls[1][1]?.method).toBe("POST")
  })

  it("rejects callback IDs that do not match the stored payment session", async () => {
    const fetch = vi.fn()
    vi.stubGlobal("fetch", fetch)
    const provider = new LuxeDarajaProviderService({}, options)

    await expect(
      provider.getWebhookActionAndData({
        data: {
          Body: {
            stkCallback: {
              CheckoutRequestID: "another_checkout",
              ResultCode: 0,
            },
          },
          luxe_payment_session: {
            id: sessionData.session_id,
            checkout_request_id: sessionData.checkout_request_id,
            amount_kes: sessionData.amount_kes,
            currency_code: sessionData.currency_code,
          },
        },
      } as never),
    ).rejects.toThrow("does not match its stored payment session")
    expect(fetch).not.toHaveBeenCalled()
  })

  it("surfaces Safaricom Daraja errorMessage details when STK push returns HTTP 400", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: "token", expires_in: 3600 })),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            requestId: "req_123",
            errorCode: "400.002.02",
            errorMessage: "Bad Request - Invalid TransactionType",
          }),
          { status: 400 },
        ),
      )
    vi.stubGlobal("fetch", fetch)
    const provider = new LuxeDarajaProviderService({}, options)

    await expect(
      provider.initiatePayment({
        amount: 2150,
        currency_code: "kes",
        data: { session_id: "payses_400", phone_number: "0712345678" },
      } as never),
    ).rejects.toThrow(
      "Safaricom Daraja request failed with HTTP 400: Bad Request - Invalid TransactionType",
    )
  })

  it("treats Safaricom HTTP 500 errorCode 500.001.1001 as pending during STK status query", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: "token", expires_in: 3600 })),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            requestId: "req_pending",
            errorCode: "500.001.1001",
            errorMessage: "The transaction is being processed",
          }),
          { status: 500 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            requestId: "req_pending",
            errorCode: "500.001.1001",
            errorMessage: "The transaction does not Exist",
          }),
          { status: 500 },
        ),
      )
    vi.stubGlobal("fetch", fetch)
    const provider = new LuxeDarajaProviderService({}, options)

    const authResult = await provider.authorizePayment({
      data: sessionData,
    } as never)
    expect(authResult).toEqual({
      status: "pending_authorization",
      data: sessionData,
    })

    const status = await provider.checkTransactionStatus(sessionData)
    expect(status).toBe("pending")
  })

  it("returns failed when customer cancels STK push (ResultCode 1032)", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: "token", expires_in: 3600 })),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ResponseCode: "0",
            ResultCode: "1032",
            CheckoutRequestID: sessionData.checkout_request_id,
          }),
        ),
      )
    vi.stubGlobal("fetch", fetch)
    const provider = new LuxeDarajaProviderService({}, options)

    const status = await provider.checkTransactionStatus(sessionData)
    expect(status).toBe("failed")
  })

  it("still throws on non-pending HTTP 500 errors during STK status query", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: "token", expires_in: 3600 })),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            requestId: "req_err",
            errorCode: "500.001.9999",
            errorMessage: "Internal gateway error",
          }),
          { status: 500 },
        ),
      )
    vi.stubGlobal("fetch", fetch)
    const provider = new LuxeDarajaProviderService({}, options)

    await expect(provider.checkTransactionStatus(sessionData)).rejects.toThrow(
      "Safaricom Daraja request failed with HTTP 500: Internal gateway error",
    )
  })
})
