import { afterEach, describe, expect, it, vi } from "vitest"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { GET } from "../src/api/store/carts/[cart_id]/mpesa-status/route"
import { assertDarajaCartPaymentConfirmed } from "../src/workflows/hooks/daraja-confirmed-payment"
import { LUXE_DARAJA_PROVIDER_ID } from "../src/modules/luxe-daraja/constants"
import { resetSharedDarajaProvider } from "../src/modules/luxe-daraja/config"

function createMockRes() {
  let statusCode = 0
  let jsonBody: unknown
  const res = {
    status(code: number) {
      statusCode = code
      return res
    },
    json(body: unknown) {
      jsonBody = body
      return res
    },
  }
  return {
    res,
    getStatus: () => statusCode,
    getBody: () => jsonBody,
  }
}

const sessionData = {
  session_id: "payses_route_1",
  checkout_request_id: "ws_CO_route_1",
  merchant_request_id: "mr_route_1",
  account_reference: "ABC123DEF456",
  amount_kes: 12700,
  currency_code: "KES",
  phone_number: "254708374149",
  status: "pending",
}

const originalEnv = { ...process.env }

function setDarajaEnv() {
  process.env.DARAJA_CONSUMER_KEY = "consumer-key"
  process.env.DARAJA_CONSUMER_SECRET = "consumer-secret"
  process.env.DARAJA_SHORTCODE = "174379"
  process.env.DARAJA_PASSKEY = "passkey"
  process.env.DARAJA_CALLBACK_URL =
    "https://payments.example.test/hooks/payment/luxe-daraja_daraja"
  process.env.DARAJA_TRANSACTION_TYPE = "CustomerPayBillOnline"
  process.env.DARAJA_ENVIRONMENT = "sandbox"
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  resetSharedDarajaProvider()
  process.env = { ...originalEnv }
})

describe("GET /store/carts/:cart_id/mpesa-status", () => {
  it("returns 404 when cart is not found", async () => {
    setDarajaEnv()
    const { res, getStatus, getBody } = createMockRes()
    const req = {
      params: { cart_id: "cart_missing" },
      scope: {
        resolve(key: string) {
          if (key === ContainerRegistrationKeys.QUERY) {
            return { graph: vi.fn().mockResolvedValue({ data: [] }) }
          }
          return { warn: vi.fn() }
        },
      },
    }

    await GET(req as never, res as never)
    expect(getStatus()).toBe(404)
    expect(getBody()).toEqual({ message: "Cart not found." })
  })

  it("returns 400 when cart has no Daraja session", async () => {
    setDarajaEnv()
    const { res, getStatus, getBody } = createMockRes()
    const req = {
      params: { cart_id: "cart_paystack" },
      scope: {
        resolve(key: string) {
          if (key === ContainerRegistrationKeys.QUERY) {
            return {
              graph: vi.fn().mockResolvedValue({
                data: [
                  {
                    id: "cart_paystack",
                    payment_collection: {
                      payment_sessions: [
                        { id: "ps_1", provider_id: "pp_luxe-paystack_paystack" },
                      ],
                    },
                  },
                ],
              }),
            }
          }
          return { warn: vi.fn() }
        },
      },
    }

    await GET(req as never, res as never)
    expect(getStatus()).toBe(400)
    expect(getBody()).toEqual({ message: "No M-Pesa payment for this cart." })
  })

  it("returns captured status without leaking phone number or session data", async () => {
    setDarajaEnv()
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: "tok", expires_in: 3600 })),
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

    const { res, getStatus, getBody } = createMockRes()
    const req = {
      params: { cart_id: "cart_1" },
      scope: {
        resolve(key: string) {
          if (key === ContainerRegistrationKeys.QUERY) {
            return {
              graph: vi.fn().mockResolvedValue({
                data: [
                  {
                    id: "cart_1",
                    payment_collection: {
                      payment_sessions: [
                        {
                          id: "ps_1",
                          provider_id: LUXE_DARAJA_PROVIDER_ID,
                          status: "pending",
                          data: sessionData,
                        },
                      ],
                    },
                  },
                ],
              }),
            }
          }
          return { warn: vi.fn() }
        },
      },
    }

    await GET(req as never, res as never)
    expect(getStatus()).toBe(200)
    expect(getBody()).toEqual({ status: "captured" })
    const serialized = JSON.stringify(getBody())
    expect(serialized).not.toContain("254708374149")
    expect(serialized).not.toContain("ws_CO_route_1")
  })

  it("returns pending with retry:true and logs warning when Safaricom query fails", async () => {
    setDarajaEnv()
    const warn = vi.fn()
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: "tok", expires_in: 3600 })),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ errorMessage: "Gateway timeout" }), {
          status: 504,
        }),
      )
    vi.stubGlobal("fetch", fetch)

    const { res, getStatus, getBody } = createMockRes()
    const req = {
      params: { cart_id: "cart_1" },
      scope: {
        resolve(key: string) {
          if (key === ContainerRegistrationKeys.QUERY) {
            return {
              graph: vi.fn().mockResolvedValue({
                data: [
                  {
                    id: "cart_1",
                    payment_collection: {
                      payment_sessions: [
                        {
                          id: "ps_1",
                          provider_id: LUXE_DARAJA_PROVIDER_ID,
                          status: "pending",
                          data: sessionData,
                        },
                      ],
                    },
                  },
                ],
              }),
            }
          }
          return { warn }
        },
      },
    }

    await GET(req as never, res as never)
    expect(getStatus()).toBe(200)
    expect(getBody()).toEqual({ status: "pending", retry: true })
    expect(warn).toHaveBeenCalledOnce()
  })

  it("reuses the cached OAuth token across consecutive status polls", async () => {
    setDarajaEnv()
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: "tok_cached", expires_in: 3600 })),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            errorCode: "500.001.1001",
            errorMessage: "The transaction is being processed",
          }),
          { status: 500 },
        ),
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

    const makeReq = () => ({
      params: { cart_id: "cart_1" },
      scope: {
        resolve(key: string) {
          if (key === ContainerRegistrationKeys.QUERY) {
            return {
              graph: vi.fn().mockResolvedValue({
                data: [
                  {
                    id: "cart_1",
                    payment_collection: {
                      payment_sessions: [
                        {
                          id: "ps_1",
                          provider_id: LUXE_DARAJA_PROVIDER_ID,
                          status: "pending",
                          data: sessionData,
                        },
                      ],
                    },
                  },
                ],
              }),
            }
          }
          return { warn: vi.fn() }
        },
      },
    })

    const first = createMockRes()
    await GET(makeReq() as never, first.res as never)
    expect(first.getStatus()).toBe(200)
    expect(first.getBody()).toEqual({ status: "pending" })

    const second = createMockRes()
    await GET(makeReq() as never, second.res as never)
    expect(second.getStatus()).toBe(200)
    expect(second.getBody()).toEqual({ status: "captured" })

    // 1 OAuth token request + 2 STK query requests = 3 total fetches
    expect(fetch).toHaveBeenCalledTimes(3)
  })
})

describe("daraja-confirmed-payment validate hook", () => {
  it("blocks cart completion when Daraja status is pending", async () => {
    setDarajaEnv()
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: "tok", expires_in: 3600 })),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            errorCode: "500.001.1001",
            errorMessage: "The transaction does not Exist",
          }),
          { status: 500 },
        ),
      )
    vi.stubGlobal("fetch", fetch)

    await expect(
      assertDarajaCartPaymentConfirmed({
        payment_collection: {
          payment_sessions: [
            { provider_id: LUXE_DARAJA_PROVIDER_ID, data: sessionData },
          ],
        },
      }),
    ).rejects.toThrow(
      "Approve the M-Pesa prompt on your phone before placing the order.",
    )
  })

  it("allows cart completion when Daraja status is captured", async () => {
    setDarajaEnv()
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: "tok", expires_in: 3600 })),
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

    await expect(
      assertDarajaCartPaymentConfirmed({
        payment_collection: {
          payment_sessions: [
            { provider_id: LUXE_DARAJA_PROVIDER_ID, data: sessionData },
          ],
        },
      }),
    ).resolves.toBeUndefined()
  })
})
