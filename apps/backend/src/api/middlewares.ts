import {
  configureStoreSearch,
  defineMiddlewares,
  type MedusaNextFunction,
  type MedusaRequest,
  type MedusaResponse,
} from "@medusajs/framework/http";
import {
  isPaystackChargeAmountConsistent,
  verifyPaystackWebhookSignature,
} from "../modules/luxe-paystack/webhook";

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

// The product index declares filterable `status` and `sales_channel_ids`, so
// the route narrows it to published products in the key's sales channels.
export default defineMiddlewares({
  routes: [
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
      matcher: "/hooks/payment/luxe-paystack_paystack",
      bodyParser: { preserveRawBody: true },
      middlewares: [verifyPaystackWebhook],
    },
  ],
});
