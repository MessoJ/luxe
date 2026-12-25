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

const ADMIN_PAGE_TITLE = "Luxe &amp; Lace — Admin Console";
const ADMIN_PAGE_DESCRIPTION =
  "Store Command Centre for Luxe &amp; Lace. Manage orders, catalog, lookbook styling, Kenya fulfillment, WhatsApp alerts &amp; Luxe AI operations.";

function renderBackendLandingHtml(req: MedusaRequest): string {
  const host = (req.headers["x-forwarded-host"] ?? req.headers.host ?? "")
    .toString()
    .split(",")[0]
    .trim();
  const proto =
    (req.headers["x-forwarded-proto"] ?? "https")
      .toString()
      .split(",")[0]
      .trim() || "https";
  const configured = process.env.BACKEND_URL?.replace(/\/+$/, "");
  const origin =
    configured ||
    (host ? `${proto}://${host}` : "https://luxe-backend-messos-projects.vercel.app");
  const storefrontUrl = (
    process.env.STOREFRONT_URL || "https://luxe.cift.systems"
  ).replace(/\/+$/, "");
  const ogImage = `${origin}/brand/og-admin`;
  const favicon = `${origin}/brand/favicon`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${ADMIN_PAGE_TITLE}</title>
  <meta name="description" content="${ADMIN_PAGE_DESCRIPTION}" />
  <meta name="robots" content="noindex, nofollow" />
  <meta name="theme-color" content="#0D0A09" />
  <link rel="icon" type="image/png" href="${favicon}" />
  <link rel="apple-touch-icon" href="${favicon}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Luxe &amp; Lace Admin" />
  <meta property="og:title" content="${ADMIN_PAGE_TITLE}" />
  <meta property="og:description" content="${ADMIN_PAGE_DESCRIPTION}" />
  <meta property="og:url" content="${origin}/" />
  <meta property="og:image" content="${ogImage}" />
  <meta property="og:image:secure_url" content="${ogImage}" />
  <meta property="og:image:type" content="image/jpeg" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="Luxe &amp; Lace — Store Command Centre" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${ADMIN_PAGE_TITLE}" />
  <meta name="twitter:description" content="${ADMIN_PAGE_DESCRIPTION}" />
  <meta name="twitter:image" content="${ogImage}" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100svh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      background:
        radial-gradient(700px 420px at 20% 15%, rgba(229, 194, 159, 0.12), transparent 62%),
        radial-gradient(520px 360px at 85% 90%, rgba(225, 29, 72, 0.08), transparent 60%),
        #0D0A09;
      color: #FAF6F1;
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }
    .card {
      width: 100%;
      max-width: 560px;
      padding: 40px 36px;
      border-radius: 22px;
      border: 1px solid rgba(247, 245, 242, 0.12);
      background: rgba(20, 15, 13, 0.88);
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
    }
    .top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 28px;
    }
    .brand {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      font-weight: 700;
      letter-spacing: 0.14em;
      font-size: 13px;
      text-transform: uppercase;
    }
    .brand img {
      width: 30px;
      height: 30px;
      border-radius: 8px;
      border: 1px solid rgba(247, 245, 242, 0.14);
    }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 5px 12px;
      border-radius: 999px;
      border: 1px solid rgba(229, 194, 159, 0.28);
      color: #E5C29F;
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.12em;
      text-transform: uppercase;
    }
    .dot {
      width: 7px;
      height: 7px;
      border-radius: 999px;
      background: #1F9D55;
      box-shadow: 0 0 8px rgba(31, 157, 85, 0.7);
    }
    h1 {
      font-family: Georgia, "Times New Roman", serif;
      font-weight: 400;
      font-size: 38px;
      line-height: 1.08;
      letter-spacing: -0.02em;
      margin-bottom: 12px;
    }
    h1 em {
      font-style: italic;
      color: #E5C29F;
    }
    p {
      font-size: 15px;
      line-height: 1.55;
      color: rgba(247, 245, 242, 0.74);
      margin-bottom: 28px;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
    }
    .btn-primary, .btn-secondary {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 44px;
      padding: 0 22px;
      border-radius: 999px;
      font-size: 14px;
      font-weight: 600;
      text-decoration: none;
      transition: opacity 150ms ease, background 150ms ease;
    }
    .btn-primary {
      background: #FAF6F1;
      color: #120D0B;
    }
    .btn-primary:hover { opacity: 0.9; }
    .btn-secondary {
      border: 1px solid rgba(247, 245, 242, 0.2);
      color: #FAF6F1;
      background: transparent;
    }
    .btn-secondary:hover { background: rgba(247, 245, 242, 0.06); }
    .foot {
      margin-top: 28px;
      padding-top: 18px;
      border-top: 1px solid rgba(247, 245, 242, 0.09);
      font-size: 11px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: rgba(247, 245, 242, 0.48);
    }
  </style>
</head>
<body>
  <main class="card">
    <div class="top">
      <span class="brand">
        <img src="${favicon}" alt="" width="30" height="30" />
        Luxe &amp; Lace
      </span>
      <span class="badge"><span class="dot"></span>Online</span>
    </div>
    <h1>Store <em>Command</em> Centre</h1>
    <p>Operations backend powering Luxe &amp; Lace orders, catalog, lookbook styling, Kenya fulfillment, WhatsApp alerts &amp; Luxe AI.</p>
    <div class="actions">
      <a class="btn-primary" href="/app">Open Admin Console &rarr;</a>
      <a class="btn-secondary" href="${storefrontUrl}/ke">Visit Storefront</a>
    </div>
    <div class="foot">Authorized Team Access Only</div>
  </main>
</body>
</html>`;
}

const serveBackendLandingPage = (
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
) => {
  if (req.path !== "/" && req.originalUrl !== "/") {
    next();
    return;
  }
  if (req.method !== "GET" && req.method !== "HEAD") {
    next();
    return;
  }

  res
    .status(200)
    .setHeader("Content-Type", "text/html; charset=utf-8")
    .setHeader("Cache-Control", "public, max-age=300, s-maxage=3600")
    .setHeader("X-Robots-Tag", "noindex, nofollow")
    .send(renderBackendLandingHtml(req));
};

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

const withPublicEdgeCache =
  (cacheControl: string) =>
  (req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) => {
    if (
      (req.method !== "GET" && req.method !== "HEAD") ||
      req.headers.authorization
    ) {
      next();
      return;
    }

    const originalWriteHead = res.writeHead.bind(res);
    res.writeHead = ((statusCode: number, ...args: unknown[]) => {
      if (statusCode === 200) {
        res.setHeader("Cache-Control", cacheControl);
        res.setHeader("Vary", "x-publishable-api-key");
      }
      return (originalWriteHead as (...params: unknown[]) => MedusaResponse)(
        statusCode,
        ...args,
      );
    }) as typeof res.writeHead;

    next();
  };

// The product index declares filterable `status` and `sales_channel_ids`, so
// the route narrows it to published products in the key's sales channels.
export default defineMiddlewares({
  routes: [
    {
      matcher: "/",
      middlewares: [serveBackendLandingPage],
    },
    {
      method: ["GET"],
      matcher: "/store/regions",
      middlewares: [
        withPublicEdgeCache(
          "public, max-age=300, s-maxage=86400, stale-while-revalidate=86400",
        ),
      ],
    },
    {
      method: ["GET"],
      matcher: "/store/product-categories",
      middlewares: [
        withPublicEdgeCache(
          "public, max-age=120, s-maxage=3600, stale-while-revalidate=86400",
        ),
      ],
    },
    {
      method: ["GET"],
      matcher: "/store/collections",
      middlewares: [
        withPublicEdgeCache(
          "public, max-age=120, s-maxage=3600, stale-while-revalidate=86400",
        ),
      ],
    },
    {
      method: ["GET"],
      matcher: "/store/shipping-policy",
      middlewares: [
        withPublicEdgeCache(
          "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
        ),
      ],
    },
    {
      method: ["GET"],
      matcher: "/store/looks",
      middlewares: [
        withPublicEdgeCache(
          "public, max-age=60, s-maxage=300, stale-while-revalidate=3600",
        ),
      ],
    },
    {
      method: ["GET"],
      matcher: "/store/storefront-settings",
      middlewares: [
        withPublicEdgeCache(
          "public, max-age=60, s-maxage=300, stale-while-revalidate=3600",
        ),
      ],
    },
    {
      method: ["GET"],
      matcher: "/store/content-blocks",
      middlewares: [
        withPublicEdgeCache(
          "public, max-age=60, s-maxage=300, stale-while-revalidate=3600",
        ),
      ],
    },
    {
      method: ["GET"],
      matcher: "/store/marketing/config",
      middlewares: [
        withPublicEdgeCache(
          "public, max-age=60, s-maxage=300, stale-while-revalidate=3600",
        ),
      ],
    },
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
