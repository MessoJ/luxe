import { randomBytes } from "node:crypto"
import {
  AbstractPaymentProvider,
  MedusaError,
  PaymentActions,
} from "@medusajs/framework/utils"
import type {
  AuthorizePaymentInput,
  CancelPaymentInput,
  CapturePaymentInput,
  DeletePaymentInput,
  GetPaymentStatusInput,
  InitiatePaymentInput,
  ProviderWebhookPayload,
  RefundPaymentInput,
  RefundPaymentOutput,
  RetrievePaymentInput,
  UpdatePaymentInput,
  WebhookActionResult,
} from "@medusajs/framework/types"
import { z } from "@medusajs/framework/zod"
import { LUXE_DARAJA_IDENTIFIER } from "./constants"

export type Options = {
  consumerKey: string
  consumerSecret: string
  shortCode: string
  passkey: string
  callbackUrl: string
  transactionType: "CustomerPayBillOnline" | "CustomerBuyGoodsOnline"
  environment: "sandbox" | "production"
}

const optionsSchema = z.strictObject({
  consumerKey: z.string().min(1),
  consumerSecret: z.string().min(1),
  shortCode: z.string().regex(/^\d{5,6}$/),
  passkey: z.string().min(1),
  callbackUrl: z.url().refine((value) => new URL(value).protocol === "https:"),
  transactionType: z.enum([
    "CustomerPayBillOnline",
    "CustomerBuyGoodsOnline",
  ]),
  environment: z.enum(["sandbox", "production"]),
})

const initDataSchema = z
  .object({
    session_id: z.string().min(1),
    phone_number: z.string().min(1),
  })
  .passthrough()

const sessionDataSchema = z
  .object({
    session_id: z.string().min(1),
    checkout_request_id: z.string().min(1),
    merchant_request_id: z.string().min(1),
    account_reference: z.string().min(1),
    amount_kes: z.number().int().positive(),
    currency_code: z.literal("KES"),
    phone_number: z.string().regex(/^254[17]\d{8}$/),
    status: z.enum(["pending", "captured", "failed", "canceled"]),
  })
  .passthrough()

const tokenResponseSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.union([z.string(), z.number()]),
})

const stkPushResponseSchema = z.object({
  ResponseCode: z.string(),
  CheckoutRequestID: z.string().min(1),
  MerchantRequestID: z.string().min(1),
})

const stkQueryResponseSchema = z
  .object({
    ResponseCode: z.string(),
    ResultCode: z.union([z.string(), z.number()]).optional(),
    ResultDesc: z.string().optional(),
    CheckoutRequestID: z.string().optional(),
  })
  .passthrough()

const callbackSchema = z.object({
  Body: z.object({
    stkCallback: z.object({
      CheckoutRequestID: z.string().min(1),
      ResultCode: z.number().int(),
    }),
  }),
})

const callbackSessionSchema = z.object({
  id: z.string().min(1),
  checkout_request_id: z.string().min(1),
  amount_kes: z.number().int().positive(),
  currency_code: z.literal("KES"),
})

type PaymentSessionData = z.infer<typeof sessionDataSchema>
type TransactionStatus = "pending" | "captured" | "failed"

const toKesAmount = (amount: InitiatePaymentInput["amount"]): number => {
  const rawAmount =
    typeof amount === "object" && amount !== null && "value" in amount
      ? String(amount.value)
      : amount.toString()
  const normalized = rawAmount.replace(/\.0+$/, "")
  const parsed = /^(?:0|[1-9]\d*)$/.exec(normalized)
  const value = parsed ? Number(normalized) : Number.NaN

  if (!parsed || value <= 0 || !Number.isSafeInteger(value)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "M-Pesa STK Push requires a positive whole-KES amount.",
    )
  }

  return value
}

export const normalizeKenyanPhoneNumber = (phoneNumber: string): string => {
  const digits = phoneNumber.replace(/[\s()+-]/g, "")
  const normalized = digits.startsWith("0")
    ? `254${digits.slice(1)}`
    : digits

  if (!/^254[17]\d{8}$/.test(normalized)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Enter a valid Kenyan mobile number for M-Pesa.",
    )
  }

  return normalized
}

export const formatDarajaTimestamp = (date: Date): string => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date)
  const value = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? ""

  return `${value("year")}${value("month")}${value("day")}${value("hour")}${value("minute")}${value("second")}`
}

const parseSessionData = (
  data: Record<string, unknown> | undefined,
): PaymentSessionData => {
  const parsed = sessionDataSchema.safeParse(data)
  if (!parsed.success) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "The M-Pesa payment session is missing its transaction details.",
    )
  }

  return parsed.data
}

const readQueryResultCode = (value: string | number | undefined) => {
  if (typeof value === "number") {
    return value
  }
  if (typeof value === "string" && /^\d+$/.test(value)) {
    return Number(value)
  }
  return undefined
}

class LuxeDarajaProviderService extends AbstractPaymentProvider<Options> {
  static identifier = LUXE_DARAJA_IDENTIFIER

  protected options_: Options
  private accessToken_: string | undefined
  private accessTokenExpiresAt_ = 0

  constructor(container: Record<string, unknown>, options: Options) {
    super(container, options)

    const parsed = optionsSchema.safeParse(options)
    if (!parsed.success) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Daraja requires credentials, a shortcode, passkey, HTTPS callback URL, transaction type, and environment.",
      )
    }

    this.options_ = parsed.data
  }

  static validateOptions(options: Record<string, unknown>): void {
    const parsed = optionsSchema.safeParse(options)
    if (!parsed.success) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Configure Daraja with valid credentials, shortcode, passkey, HTTPS callback URL, transaction type, and environment.",
      )
    }
  }

  async initiatePayment(input: InitiatePaymentInput) {
    return this.startStkPush(input.amount, input.currency_code, input.data)
  }

  async updatePayment(input: UpdatePaymentInput) {
    const priorData = sessionDataSchema.safeParse(input.data)
    if (priorData.success) {
      const requestedAmount = toKesAmount(input.amount)
      const requestedPhone = normalizeKenyanPhoneNumber(
        String(input.data?.phone_number ?? priorData.data.phone_number),
      )

      if (
        priorData.data.amount_kes === requestedAmount &&
        priorData.data.phone_number === requestedPhone
      ) {
        return { status: "pending" as const, data: priorData.data }
      }

      const priorStatus = await this.getTransactionStatus(priorData.data)
      if (priorStatus === "pending") {
        throw new MedusaError(
          MedusaError.Types.NOT_ALLOWED,
          "An M-Pesa prompt is still pending. Confirm or wait for it before changing the payment details.",
        )
      }
    }

    return this.startStkPush(input.amount, input.currency_code, input.data)
  }

  async deletePayment(input: DeletePaymentInput) {
    const existing = sessionDataSchema.safeParse(input.data)
    if (existing.success && (await this.getTransactionStatus(existing.data)) === "pending") {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "The M-Pesa prompt is still pending and cannot be removed yet.",
      )
    }

    return { data: input.data ?? {} }
  }

  async authorizePayment(input: AuthorizePaymentInput) {
    const sessionData = parseSessionData(input.data)
    const status = await this.getTransactionStatus(sessionData)

    if (status === "pending") {
      return {
        status: "pending_authorization" as const,
        data: sessionData,
      }
    }
    if (status === "failed") {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Safaricom has not confirmed this M-Pesa payment.",
      )
    }

    return {
      status: "captured" as const,
      data: { ...sessionData, status: "captured" as const },
    }
  }

  async capturePayment(input: CapturePaymentInput) {
    const sessionData = parseSessionData(input.data)
    const status = await this.getTransactionStatus(sessionData)

    if (status !== "captured") {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Only a Safaricom-confirmed M-Pesa payment can be captured.",
      )
    }

    return { data: { ...sessionData, status: "captured" as const } }
  }

  async refundPayment(_input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Daraja reversals are not configured. Do not mark this refund complete.",
    )
  }

  async retrievePayment(input: RetrievePaymentInput) {
    const sessionData = parseSessionData(input.data)
    const status = await this.getTransactionStatus(sessionData)
    return { data: { ...sessionData, status } }
  }

  async cancelPayment(input: CancelPaymentInput) {
    const sessionData = parseSessionData(input.data)
    const status = await this.getTransactionStatus(sessionData)

    if (status === "captured") {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "A confirmed M-Pesa payment cannot be canceled; refund it instead.",
      )
    }
    if (status === "pending") {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Safaricom has not confirmed cancellation of the pending M-Pesa prompt.",
      )
    }

    return { data: { ...sessionData, status: "canceled" as const } }
  }

  async getPaymentStatus(input: GetPaymentStatusInput) {
    const sessionData = parseSessionData(input.data)
    const status = await this.getTransactionStatus(sessionData)

    if (status === "captured") {
      return {
        status: "captured" as const,
        data: { ...sessionData, status: "captured" as const },
      }
    }
    if (status === "pending") {
      return {
        status: "pending_authorization" as const,
        data: sessionData,
      }
    }

    return {
      status: "error" as const,
      data: { ...sessionData, status: "failed" as const },
    }
  }

  async getWebhookActionAndData(
    payload: ProviderWebhookPayload["payload"],
  ): Promise<WebhookActionResult> {
    const callback = callbackSchema.safeParse(payload.data)
    if (!callback.success) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "The Daraja callback payload is invalid.",
      )
    }

    const linkedSession = callbackSessionSchema.safeParse(
      payload.data.luxe_payment_session,
    )
    if (
      !linkedSession.success ||
      linkedSession.data.checkout_request_id !==
        callback.data.Body.stkCallback.CheckoutRequestID
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "The Daraja callback does not match its stored payment session.",
      )
    }

    const result = await this.queryTransaction(
      callback.data.Body.stkCallback.CheckoutRequestID,
      linkedSession.data.amount_kes,
      linkedSession.data.currency_code,
    )
    const callbackResultCode = callback.data.Body.stkCallback.ResultCode

    if (
      result.resultCode !== undefined &&
      result.resultCode !== callbackResultCode
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "The Daraja callback result does not match Safaricom's verified result.",
      )
    }

    if (result.status === "pending") {
      return { action: PaymentActions.PENDING }
    }
    if (result.status === "failed") {
      return {
        action: PaymentActions.FAILED,
        data: {
          session_id: linkedSession.data.id,
          amount: String(linkedSession.data.amount_kes),
        },
      }
    }

    return {
      action: PaymentActions.SUCCESSFUL,
      data: {
        session_id: linkedSession.data.id,
        amount: String(linkedSession.data.amount_kes),
      },
    }
  }

  private async startStkPush(
    amount: InitiatePaymentInput["amount"],
    currencyCode: string,
    rawData: Record<string, unknown> | undefined,
  ) {
    if (currencyCode.toUpperCase() !== "KES") {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "M-Pesa checkout is configured for KES only.",
      )
    }

    const parsedData = initDataSchema.safeParse(rawData)
    if (!parsedData.success) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "M-Pesa checkout requires a payment session and Kenyan mobile number.",
      )
    }

    const amountKes = toKesAmount(amount)
    const phoneNumber = normalizeKenyanPhoneNumber(
      parsedData.data.phone_number,
    )
    const timestamp = formatDarajaTimestamp(new Date())
    const password = Buffer.from(
      `${this.options_.shortCode}${this.options_.passkey}${timestamp}`,
    ).toString("base64")
    const callbackUrl = new URL(
      "/hooks/payment/luxe-daraja_daraja",
      this.options_.callbackUrl,
    )
    callbackUrl.searchParams.set("session_id", parsedData.data.session_id)
    const accountReference = randomBytes(6).toString("hex").toUpperCase()
    const accessToken = await this.getAccessToken()

    const response = await this.request(
      "/mpesa/stkpush/v1/processrequest",
      accessToken,
      {
        method: "POST",
        body: JSON.stringify({
          BusinessShortCode: this.options_.shortCode,
          Password: password,
          Timestamp: timestamp,
          TransactionType: this.options_.transactionType,
          Amount: amountKes,
          PartyA: phoneNumber,
          PartyB: this.options_.shortCode,
          PhoneNumber: phoneNumber,
          CallBackURL: callbackUrl.toString(),
          AccountReference: accountReference,
          TransactionDesc: "Order payment",
        }),
      },
    )
    const parsedResponse = stkPushResponseSchema.safeParse(response)

    if (!parsedResponse.success || parsedResponse.data.ResponseCode !== "0") {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "Safaricom returned an unexpected M-Pesa STK Push response.",
      )
    }

    const sessionData: PaymentSessionData = {
      session_id: parsedData.data.session_id,
      checkout_request_id: parsedResponse.data.CheckoutRequestID,
      merchant_request_id: parsedResponse.data.MerchantRequestID,
      account_reference: accountReference,
      amount_kes: amountKes,
      currency_code: "KES",
      phone_number: phoneNumber,
      status: "pending",
    }

    return {
      id: parsedResponse.data.CheckoutRequestID,
      status: "pending" as const,
      data: sessionData,
    }
  }

  async checkTransactionStatus(
    data: Record<string, unknown> | undefined,
  ): Promise<TransactionStatus> {
    const sessionData = parseSessionData(data)
    return this.getTransactionStatus(sessionData)
  }

  private async getTransactionStatus(
    sessionData: PaymentSessionData,
  ): Promise<TransactionStatus> {
    const result = await this.queryTransaction(
      sessionData.checkout_request_id,
      sessionData.amount_kes,
      sessionData.currency_code,
    )
    return result.status
  }

  private async queryTransaction(
    checkoutRequestId: string,
    amountKes: number,
    currencyCode: string,
  ): Promise<{ status: TransactionStatus; resultCode?: number }> {
    if (currencyCode !== "KES" || amountKes <= 0) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "The M-Pesa payment session has an invalid amount or currency.",
      )
    }

    const timestamp = formatDarajaTimestamp(new Date())
    const password = Buffer.from(
      `${this.options_.shortCode}${this.options_.passkey}${timestamp}`,
    ).toString("base64")
    const accessToken = await this.getAccessToken()
    const { ok, status, body: response } = await this.requestRaw(
      "/mpesa/stkpushquery/v1/query",
      accessToken,
      {
        method: "POST",
        body: JSON.stringify({
          BusinessShortCode: this.options_.shortCode,
          Password: password,
          Timestamp: timestamp,
          CheckoutRequestID: checkoutRequestId,
        }),
      },
    )

    if (!ok) {
      const errorCode =
        response && typeof response === "object"
          ? (response as Record<string, unknown>).errorCode
          : undefined
      if (status === 500 && errorCode === "500.001.1001") {
        return { status: "pending" }
      }
      this.throwRequestError(status, response)
    }

    const parsedResponse = stkQueryResponseSchema.safeParse(response)

    if (
      !parsedResponse.success ||
      parsedResponse.data.ResponseCode !== "0" ||
      (parsedResponse.data.CheckoutRequestID &&
        parsedResponse.data.CheckoutRequestID !== checkoutRequestId)
    ) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "Safaricom could not verify the M-Pesa payment session.",
      )
    }

    const resultCode = readQueryResultCode(parsedResponse.data.ResultCode)
    if (resultCode === undefined) {
      return { status: "pending" }
    }

    return {
      status: resultCode === 0 ? "captured" : "failed",
      resultCode,
    }
  }

  private async getAccessToken(): Promise<string> {
    if (this.accessToken_ && Date.now() < this.accessTokenExpiresAt_) {
      return this.accessToken_
    }

    const baseUrl = this.getBaseUrl()
    const credentials = Buffer.from(
      `${this.options_.consumerKey}:${this.options_.consumerSecret}`,
    ).toString("base64")
    const response = await fetch(
      `${baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
      {
        method: "GET",
        headers: { Authorization: `Basic ${credentials}` },
        signal: AbortSignal.timeout(20_000),
      },
    )
    const body = await this.readJsonResponse(response)
    const parsed = tokenResponseSchema.safeParse(body)

    if (!response.ok || !parsed.success) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        `Safaricom Daraja authentication failed with HTTP ${response.status}.`,
      )
    }

    const expiresIn = Number(parsed.data.expires_in)
    if (!Number.isFinite(expiresIn) || expiresIn <= 0) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "Safaricom returned an invalid Daraja token lifetime.",
      )
    }

    this.accessToken_ = parsed.data.access_token
    this.accessTokenExpiresAt_ = Date.now() + Math.max(0, expiresIn - 60) * 1000
    return this.accessToken_
  }

  private async requestRaw(
    path: string,
    accessToken: string,
    init: RequestInit,
  ): Promise<{ ok: boolean; status: number; body: unknown }> {
    const response = await fetch(`${this.getBaseUrl()}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(20_000),
    })
    const body = await this.readJsonResponse(response)
    return { ok: response.ok, status: response.status, body }
  }

  private throwRequestError(status: number, body: unknown): never {
    const record =
      body && typeof body === "object"
        ? (body as Record<string, unknown>)
        : undefined
    const rawDetail =
      typeof record?.errorMessage === "string"
        ? record.errorMessage
        : typeof record?.ResponseDescription === "string"
          ? record.ResponseDescription
          : ""
    const detail = rawDetail.trim()
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      detail
        ? `Safaricom Daraja request failed with HTTP ${status}: ${detail}`
        : `Safaricom Daraja request failed with HTTP ${status}.`,
    )
  }

  private async request(
    path: string,
    accessToken: string,
    init: RequestInit,
  ): Promise<unknown> {
    const { ok, status, body } = await this.requestRaw(path, accessToken, init)
    if (!ok) {
      this.throwRequestError(status, body)
    }
    return body
  }

  private async readJsonResponse(response: Response): Promise<unknown> {
    const body = await response.text()
    try {
      return JSON.parse(body) as unknown
    } catch (error) {
      if (!(error instanceof SyntaxError)) {
        throw error
      }
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        `Safaricom Daraja returned invalid JSON with HTTP ${response.status}.`,
      )
    }
  }

  private getBaseUrl(): string {
    return this.options_.environment === "sandbox"
      ? "https://sandbox.safaricom.co.ke"
      : "https://api.safaricom.co.ke"
  }
}

export { toKesAmount }
export default LuxeDarajaProviderService
