import { randomUUID } from "node:crypto";
import {
  AbstractPaymentProvider,
  MedusaError,
  PaymentActions,
} from "@medusajs/framework/utils";
import type {
  AuthorizePaymentInput,
  CapturePaymentInput,
  CancelPaymentInput,
  DeletePaymentInput,
  GetPaymentStatusInput,
  InitiatePaymentInput,
  ProviderWebhookPayload,
  RefundPaymentInput,
  RetrievePaymentInput,
  UpdatePaymentInput,
  WebhookActionResult,
} from "@medusajs/framework/types";
import { z } from "@medusajs/framework/zod";
import { LUXE_PAYSTACK_IDENTIFIER } from "./constants";
import { verifyPaystackWebhookSignature } from "./webhook";

type Options = {
  publicKey: string;
  secretKey: string;
};

const optionsSchema = z.object({
  publicKey: z
    .string()
    .regex(/^pk_test_/, "A Paystack test public key is required."),
  secretKey: z
    .string()
    .regex(/^sk_test_/, "A Paystack test secret key is required."),
});

const initDataSchema = z.object({
  cart_id: z.string().min(1),
  callback_url: z.string().url(),
  email: z.string().email(),
  session_id: z.string().min(1),
});

const sessionDataSchema = z
  .object({
    reference: z.string().min(1),
    amount_subunits: z.number().int().positive(),
    currency_code: z.literal("KES"),
    session_id: z.string().min(1).optional(),
  })
  .passthrough();

const initResponseSchema = z.object({
  status: z.literal(true),
  data: z.object({
    authorization_url: z.string().url(),
    reference: z.string().min(1),
  }),
});

const transactionResponseSchema = z.object({
  status: z.literal(true),
  data: z.object({
    reference: z.string().min(1),
    amount: z.number().int(),
    currency: z.string().length(3),
    status: z.string(),
  }),
});

const refundDataSchema = z
  .object({
    reference: z.string().min(8).max(64),
    amount: z.number().int().positive(),
    currency: z.string().length(3),
    status: z.string().min(1),
  })
  .passthrough();

const refundResponseSchema = z.object({
  status: z.literal(true),
  data: refundDataSchema,
});

const refundListResponseSchema = z.object({
  status: z.literal(true),
  data: z.array(refundDataSchema),
});

const duplicateRefundResponseSchema = z.object({
  status: z.literal(false),
  message: z.string(),
});

type PaymentSessionData = z.infer<typeof sessionDataSchema>;
type PaystackTransaction = z.infer<typeof transactionResponseSchema>["data"];
type ExpectedTransaction = Pick<
  PaymentSessionData,
  "reference" | "amount_subunits" | "currency_code"
>;

const webhookEventSchema = z.object({
  event: z.string(),
  data: z.record(z.string(), z.unknown()),
});

const successfulChargeSchema = z.object({
  reference: z.string().min(1),
  amount: z.number().int().positive(),
  currency: z.string().length(3),
  status: z.string(),
  metadata: z.unknown(),
});

const webhookMetadataSchema = z.object({
  provider: z.literal(LUXE_PAYSTACK_IDENTIFIER),
  session_id: z.string().min(1),
  amount_subunits: z.number().int().positive(),
  currency_code: z.literal("KES"),
});

export const toSubunits = (
  amount:
    | number
    | string
    | { value: number | string; precision: number }
    | { toString(): string },
) => {
  const rawAmount =
    typeof amount === "object" && "value" in amount
      ? String(amount.value)
      : amount.toString();
  const amountString = rawAmount
    .replace(/(\.\d*?)0+$/, "$1")
    .replace(/\.$/, "");
  const parsed = /^(\d+)(?:\.(\d{1,2}))?$/.exec(amountString);
  const majorUnits = parsed ? Number(parsed[1]) : Number.NaN;
  const minorUnits = parsed ? Number((parsed[2] ?? "").padEnd(2, "0")) : 0;
  const subunits = majorUnits * 100 + minorUnits;

  if (!parsed || subunits <= 0 || !Number.isSafeInteger(subunits)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Paystack requires a positive KES amount with at most two decimal places.",
    );
  }

  return subunits;
};

const parseSessionData = (data: Record<string, unknown> | undefined) => {
  const parsed = sessionDataSchema.safeParse(data);

  if (!parsed.success) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "The Paystack payment session is missing required transaction details.",
    );
  }

  return parsed.data;
};

class LuxePaystackProviderService extends AbstractPaymentProvider<Options> {
  static identifier = LUXE_PAYSTACK_IDENTIFIER;

  protected options_: Options;

  constructor(container: Record<string, unknown>, options: Options) {
    super(container, options);

    const parsedOptions = optionsSchema.safeParse(options);
    if (!parsedOptions.success) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Paystack test public and secret keys are required.",
      );
    }

    this.options_ = parsedOptions.data;
  }

  static validateOptions(options: Record<string, unknown>): void {
    const parsed = optionsSchema.safeParse(options);
    if (!parsed.success) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Configure Paystack with test-mode public and secret keys.",
      );
    }
  }

  async initiatePayment(input: InitiatePaymentInput) {
    const transaction = await this.createTransaction(
      input.amount,
      input.currency_code,
      input.data,
      input.context?.customer?.email,
    );

    return {
      id: transaction.data.reference,
      status: "pending" as const,
      data: transaction.sessionData,
    };
  }

  async updatePayment(input: UpdatePaymentInput) {
    const transaction = await this.createTransaction(
      input.amount,
      input.currency_code,
      input.data,
    );

    return {
      status: "pending" as const,
      data: transaction.sessionData,
    };
  }

  async deletePayment(input: DeletePaymentInput) {
    return { data: input.data ?? {} };
  }

  async authorizePayment(input: AuthorizePaymentInput) {
    const sessionData = parseSessionData(input.data);
    const transaction = await this.verifyTransaction(sessionData);

    if (transaction.status !== "success") {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Paystack has not confirmed this payment.",
      );
    }

    return {
      status: "captured" as const,
      data: { ...sessionData, status: "captured" },
    };
  }

  async capturePayment(input: CapturePaymentInput) {
    const sessionData = parseSessionData(input.data);
    const transaction = await this.verifyTransaction(sessionData);

    if (transaction.status !== "success") {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Paystack has not confirmed this payment.",
      );
    }

    return { data: { ...sessionData, status: "captured" } };
  }

  async refundPayment(input: RefundPaymentInput) {
    const sessionData = parseSessionData(input.data);
    const transaction = await this.verifyTransaction(sessionData);

    if (transaction.status !== "success") {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Only a confirmed Paystack payment can be refunded.",
      );
    }

    const refundReference = input.context?.idempotency_key;

    if (!refundReference || !/^[A-Za-z0-9_-]{8,64}$/.test(refundReference)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "The Payment Module did not provide a valid refund idempotency key.",
      );
    }

    const amountSubunits = toSubunits(input.amount);
    const payload = await this.request(
      "/refund",
      {
        method: "POST",
        body: JSON.stringify({
          transaction: sessionData.reference,
          amount: amountSubunits,
          reference: refundReference,
        }),
      },
      [409],
    );
    const parsed = refundResponseSchema.safeParse(payload);
    let refund: z.infer<typeof refundDataSchema>;

    if (parsed.success) {
      refund = parsed.data.data;
    } else {
      const duplicate = duplicateRefundResponseSchema.safeParse(payload);
      if (
        !duplicate.success ||
        !duplicate.data.message.toLowerCase().includes("already exists")
      ) {
        throw new MedusaError(
          MedusaError.Types.UNEXPECTED_STATE,
          "Paystack returned an unexpected refund response.",
        );
      }

      const existingPayload = await this.request(
        `/refund?reference=${encodeURIComponent(refundReference)}`,
        { method: "GET" },
      );
      const existing = refundListResponseSchema.safeParse(existingPayload);
      refund =
        existing.data?.data.find(
          (candidate) => candidate.reference === refundReference,
        ) ??
        (() => {
          throw new MedusaError(
            MedusaError.Types.UNEXPECTED_STATE,
            "Paystack could not confirm the existing refund.",
          );
        })();
    }

    if (
      refund.reference !== refundReference ||
      refund.amount !== amountSubunits ||
      refund.currency.toUpperCase() !== sessionData.currency_code
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "The Paystack refund does not match the payment refund request.",
      );
    }

    if (!["pending", "processing", "processed"].includes(refund.status)) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        `Paystack refund ${refundReference} has status "${refund.status}" and needs attention.`,
      );
    }

    return { data: { ...sessionData, refund } };
  }

  async retrievePayment(input: RetrievePaymentInput) {
    const sessionData = parseSessionData(input.data);
    const transaction = await this.verifyTransaction(sessionData);

    return { data: { ...sessionData, transaction } };
  }

  async cancelPayment(input: CancelPaymentInput) {
    const sessionData = parseSessionData(input.data);
    const transaction = await this.verifyTransaction(sessionData);

    if (transaction.status === "success") {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "A confirmed Paystack payment cannot be canceled; refund it instead.",
      );
    }

    return { data: { ...sessionData, status: "canceled" } };
  }

  async getPaymentStatus(input: GetPaymentStatusInput) {
    const sessionData = parseSessionData(input.data);
    const transaction = await this.verifyTransaction(sessionData);

    if (transaction.status === "success") {
      return { status: "captured" as const, data: transaction };
    }
    if (transaction.status === "pending" || transaction.status === "ongoing") {
      return { status: "pending" as const, data: transaction };
    }
    if (transaction.status === "abandoned") {
      return { status: "canceled" as const, data: transaction };
    }

    return { status: "error" as const, data: transaction };
  }

  async getWebhookActionAndData(
    payload: ProviderWebhookPayload["payload"],
  ): Promise<WebhookActionResult> {
    if (
      !verifyPaystackWebhookSignature(
        payload.rawData,
        payload.headers,
        this.options_.secretKey,
      )
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Paystack webhook signature is invalid.",
      );
    }

    const event = webhookEventSchema.safeParse(payload.data);
    if (!event.success) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Paystack webhook payload is invalid.",
      );
    }

    if (event.data.event !== "charge.success") {
      return { action: PaymentActions.NOT_SUPPORTED };
    }

    const charge = successfulChargeSchema.safeParse(event.data.data);
    if (!charge.success) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Paystack success event is missing transaction details.",
      );
    }

    const metadata = this.parseWebhookMetadata(charge.data.metadata);
    if (
      charge.data.status !== "success" ||
      charge.data.amount !== metadata.amount_subunits ||
      charge.data.currency.toUpperCase() !== metadata.currency_code
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Paystack webhook transaction does not match its payment session.",
      );
    }

    const transaction = await this.verifyTransaction({
      reference: charge.data.reference,
      amount_subunits: metadata.amount_subunits,
      currency_code: metadata.currency_code,
    });

    if (transaction.status !== "success") {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Paystack has not confirmed this payment.",
      );
    }

    return {
      action: PaymentActions.SUCCESSFUL,
      data: {
        session_id: metadata.session_id,
        amount: (transaction.amount / 100).toFixed(2),
      },
    };
  }

  private parseWebhookMetadata(value: unknown) {
    let metadataValue = value;
    if (typeof value === "string") {
      try {
        metadataValue = JSON.parse(value);
      } catch {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          "Paystack webhook metadata is invalid.",
        );
      }
    }

    const parsed = webhookMetadataSchema.safeParse(metadataValue);
    if (!parsed.success) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Paystack webhook metadata is missing its Medusa payment session.",
      );
    }

    return parsed.data;
  }

  private async createTransaction(
    amount: InitiatePaymentInput["amount"],
    currencyCode: string,
    rawData: Record<string, unknown> | undefined,
    contextEmail?: string,
  ) {
    if (currencyCode.toUpperCase() !== "KES") {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Paystack checkout is configured for KES only.",
      );
    }

    const parsedData = initDataSchema.safeParse(rawData);
    if (!parsedData.success) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Paystack checkout needs a cart, customer email, and return URL.",
      );
    }

    const email = contextEmail ?? parsedData.data.email;
    const amountSubunits = toSubunits(amount);
    const reference = `luxe-${randomUUID()}`;
    const initialized = await this.request("/transaction/initialize", {
      method: "POST",
      body: JSON.stringify({
        email,
        amount: amountSubunits,
        currency: "KES",
        channels: ["card"],
        reference,
        callback_url: parsedData.data.callback_url,
        metadata: {
          cart_id: parsedData.data.cart_id,
          provider: LUXE_PAYSTACK_IDENTIFIER,
          session_id: parsedData.data.session_id,
          amount_subunits: amountSubunits,
          currency_code: "KES",
        },
      }),
    });
    const parsedResponse = initResponseSchema.safeParse(initialized);

    if (!parsedResponse.success) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "Paystack returned an unexpected checkout response.",
      );
    }

    if (parsedResponse.data.data.reference !== reference) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "Paystack returned a different transaction reference.",
      );
    }

    const sessionData: PaymentSessionData = {
      ...parsedData.data,
      reference,
      amount_subunits: amountSubunits,
      currency_code: "KES",
      authorization_url: parsedResponse.data.data.authorization_url,
      status: "pending",
    };

    return { data: parsedResponse.data.data, sessionData };
  }

  private async verifyTransaction(
    sessionData: ExpectedTransaction,
  ): Promise<PaystackTransaction> {
    const payload = await this.request(
      `/transaction/verify/${encodeURIComponent(sessionData.reference)}`,
      { method: "GET" },
    );
    const parsedResponse = transactionResponseSchema.safeParse(payload);

    if (!parsedResponse.success) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "Paystack returned an unexpected transaction response.",
      );
    }

    const transaction = parsedResponse.data.data;
    if (
      transaction.reference !== sessionData.reference ||
      transaction.amount !== sessionData.amount_subunits ||
      transaction.currency.toUpperCase() !== sessionData.currency_code
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "The Paystack transaction does not match the payment session.",
      );
    }

    return transaction;
  }

  private async request(
    path: string,
    init: RequestInit,
    acceptedStatuses: readonly number[] = [],
  ): Promise<unknown> {
    const response = await fetch(`https://api.paystack.co${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${this.options_.secretKey}`,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok && !acceptedStatuses.includes(response.status)) {
      const errorBody = await response.text();
      let providerMessage: string | undefined;
      try {
        const parsed = JSON.parse(errorBody) as { message?: unknown };
        providerMessage =
          typeof parsed.message === "string" ? parsed.message : undefined;
      } catch (error) {
        if (!(error instanceof SyntaxError)) {
          throw error;
        }
      }

      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        `Paystack request failed with HTTP ${response.status}${
          providerMessage ? `: ${providerMessage}` : "."
        }`,
      );
    }

    return response.json();
  }
}

export default LuxePaystackProviderService;
