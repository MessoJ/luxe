import {
  authenticate,
  configureStoreSearch,
  defineMiddlewares,
  type MedusaNextFunction,
  type MedusaRequest,
  type MedusaResponse,
} from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { validateCustomerReturnRequest } from "./middlewares/validate-customer-return";
import {
  isPaystackChargeAmountConsistent,
  verifyPaystackWebhookSignature,
} from "../modules/luxe-paystack/webhook";
import {
  isCourierProvider,
  verifyCourierWebhookSignature,
} from "../modules/luxe-order-tracking/webhook";
import { LUXE_DARAJA_PROVIDER_ID } from "../modules/luxe-daraja/constants";
import { authorizeLuxeAdminRequest } from "../modules/luxe-admin-access/authorization";

const verifyPaystackWebhook = (
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
) => {
  const secretKey = process.env.PAYSTACK_SECRET_KEY;

  if (!secretKey) {
    res.status(503).send("Paystack webhook verification is not configured.");
    return;
  }

  if (!req.rawBody) {
    res.status(400).send("Paystack webhook body is missing.");
    return;
  }

  if (!verifyPaystackWebhookSignature(req.rawBody, req.headers, secretKey)) {
    res.status(401).send("Invalid Paystack webhook signature.");
    return;
  }

  if (!isPaystackChargeAmountConsistent(req.body)) {
    res
      .status(400)
      .send("Paystack webhook amount or currency does not match its metadata.");
    return;
  }

  next();
};

const bindDarajaPaymentSession = async (
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
) => {
  const sessionId = req.query.session_id;
  const body = req.body as {
    Body?: { stkCallback?: { CheckoutRequestID?: unknown } };
  };
  const callback = body.Body?.stkCallback;
  const checkoutRequestId = callback?.CheckoutRequestID;

  if (typeof sessionId !== "string" || typeof checkoutRequestId !== "string") {
    res
      .status(400)
      .send("Daraja callback is missing its payment session binding.");
    return;
  }

  try {
    const paymentModule = req.scope.resolve(Modules.PAYMENT);
    const session = await paymentModule.retrievePaymentSession(sessionId);
    const data = session.data as Record<string, unknown> | undefined;

    if (
      session.provider_id !== LUXE_DARAJA_PROVIDER_ID ||
      data?.checkout_request_id !== checkoutRequestId ||
      typeof data.amount_kes !== "number" ||
      data.currency_code !== "KES"
    ) {
      res
        .status(400)
        .send("Daraja callback does not match its stored payment session.");
      return;
    }

    (req.body as Record<string, unknown>).luxe_payment_session = {
      id: session.id,
      checkout_request_id: data.checkout_request_id,
      amount_kes: data.amount_kes,
      currency_code: data.currency_code,
    };
    next();
  } catch {
    res.status(400).send("Daraja payment session could not be verified.");
  }
};

const verifyCourierWebhook = (
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
) => {
  const provider = req.path.split("/").filter(Boolean).at(-1);
  if (!provider || !isCourierProvider(provider)) {
    res.status(400).send("Unsupported courier webhook provider.");
    return;
  }

  const secret =
    provider === "mtaani"
      ? process.env.MTAANI_WEBHOOK_SECRET
      : process.env.FARGO_WEBHOOK_SECRET;
  if (!secret) {
    res.status(503).send("Courier webhook verification is not configured.");
    return;
  }
  if (!req.rawBody) {
    res.status(400).send("Courier webhook body is missing.");
    return;
  }
  if (
    !verifyCourierWebhookSignature(
      req.rawBody,
      req.headers["x-luxe-signature"],
      secret,
    )
  ) {
    res.status(401).send("Invalid courier webhook signature.");
    return;
  }

  next();
};

// The product index declares filterable `status` and `sales_channel_ids`, so
// the route narrows it to published products in the key's sales channels.
export default defineMiddlewares({
  routes: [
    {
      matcher: "/admin",
      middlewares: [authorizeLuxeAdminRequest],
    },
    {
      method: ["POST"],
      matcher: "/store/returns",
      middlewares: [
        authenticate("customer", ["session", "bearer"]),
        validateCustomerReturnRequest,
      ],
    },
    {
      method: ["POST", "GET"],
      matcher: "/store/customers/me/data-deletion-requests",
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      method: ["POST"],
      matcher: "/store/search",
      middlewares: [
        configureStoreSearch({
          allowed_indexes: {
            product: true,
          },
        }),
      ],
    },
    {
      method: ["POST"],
      matcher: "/store/ai/try-on",
      bodyParser: { sizeLimit: "10mb" },
    },
    {
      method: ["POST"],
      matcher: "/hooks/payment/luxe-paystack_paystack",
      bodyParser: { preserveRawBody: true },
      middlewares: [verifyPaystackWebhook],
    },
    {
      method: ["POST"],
      matcher: "/hooks/payment/luxe-daraja_daraja",
      middlewares: [bindDarajaPaymentSession],
    },
    {
      method: ["POST"],
      matcher: "/hooks/courier/*",
      bodyParser: { preserveRawBody: true },
      middlewares: [verifyCourierWebhook],
    },
  ],
});
