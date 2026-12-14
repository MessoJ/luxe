import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { loadEnv, defineConfig, MedusaError } from "@medusajs/framework/utils";
import { LUXE_PAYSTACK_CONFIG_ID } from "./src/modules/luxe-paystack/constants";
import { LUXE_DARAJA_CONFIG_ID } from "./src/modules/luxe-daraja/constants";
import { getDarajaOptionsFromEnv } from "./src/modules/luxe-daraja/config";
import { LUXE_MEDIA_MODULE } from "./src/modules/luxe-media/constants";
import { LUXE_CUSTOMER_DATA_REQUESTS_MODULE } from "./src/modules/luxe-customer-data-requests/constants";
import "./src/workflows/shipping-pricing-context";
import "./src/workflows/luxe-promotions";

loadEnv(process.env.NODE_ENV || "development", process.cwd());

const rootEnvPath = resolve(process.cwd(), "../../.env");
if (existsSync(rootEnvPath)) {
  process.loadEnvFile(rootEnvPath);
}

const meilisearchHost = process.env.MEILISEARCH_HOST;
const meilisearchApiKey = process.env.MEILISEARCH_API_KEY;
const vercelBlobToken = process.env.BLOB_READ_WRITE_TOKEN;
const backendUrl =
  process.env.TEST_TYPE === "integration:http"
    ? `http://localhost:${process.env.PORT ?? "9000"}`
    : process.env.BACKEND_URL?.replace(/\/+$/, "");
const meilisearchEnabled = Boolean(
  meilisearchHost &&
    meilisearchApiKey &&
    process.env.TEST_TYPE !== "integration:http",
);
const paystackPublicKey = process.env.PAYSTACK_PUBLIC_KEY;
const paystackSecretKey = process.env.PAYSTACK_SECRET_KEY;
const resendApiKey = process.env.RESEND_API_KEY;
const resendFromEmail = process.env.RESEND_FROM_EMAIL;
const resendConfigured = Boolean(resendApiKey && resendFromEmail);
const darajaOptions = getDarajaOptionsFromEnv();
const darajaConfigured = darajaOptions !== null;
const storefrontBaseUrl = (
  process.env.STOREFRONT_URL || "http://localhost:18000"
).replace(/\/+$/, "");
const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;
const googleCallbackUrl =
  process.env.GOOGLE_CALLBACK_URL ||
  `${storefrontBaseUrl}/ke/account/oauth/callback/google`;
const googleConfigured = Boolean(googleClientId && googleClientSecret);
const appleClientId = process.env.APPLE_CLIENT_ID;
const appleClientSecret = process.env.APPLE_CLIENT_SECRET;
const appleCallbackUrl =
  process.env.APPLE_CALLBACK_URL ||
  `${storefrontBaseUrl}/ke/account/oauth/callback/apple`;
const appleConfigured = Boolean(appleClientId && appleClientSecret);

if (Boolean(paystackPublicKey) !== Boolean(paystackSecretKey)) {
  throw new MedusaError(
    MedusaError.Types.INVALID_DATA,
    "Both Paystack test keys must be configured together.",
  );
}

const useSslDb =
  Boolean(process.env.DATABASE_URL) &&
  (process.env.DATABASE_URL!.includes("sslmode=require") ||
    process.env.DATABASE_URL!.includes("neon.tech"));

const paymentProviders = [
  ...(paystackPublicKey && paystackSecretKey
    ? [
        {
          resolve: "./src/modules/luxe-paystack",
          id: LUXE_PAYSTACK_CONFIG_ID,
          options: {
            publicKey: paystackPublicKey,
            secretKey: paystackSecretKey,
          },
        },
      ]
    : []),
  ...(darajaConfigured
    ? [
        {
          resolve: "./src/modules/luxe-daraja",
          id: LUXE_DARAJA_CONFIG_ID,
          options: darajaOptions,
        },
      ]
    : []),
];

module.exports = defineConfig({
  plugins: [
    ...(meilisearchEnabled
      ? [
          {
            resolve: "@rokmohar/medusa-plugin-meilisearch",
            options: {},
          },
        ]
      : []),
  ],
  modules: [
    { resolve: "./src/modules/luxe-admin-access" },
    ...(googleConfigured || appleConfigured
      ? [
          {
            resolve: "@medusajs/medusa/auth",
            options: {
              providers: [
                {
                  resolve: "@medusajs/medusa/auth-emailpass",
                  id: "emailpass",
                },
                ...(googleConfigured
                  ? [
                      {
                        resolve: "@medusajs/medusa/auth-google",
                        id: "google",
                        options: {
                          clientId: googleClientId!,
                          clientSecret: googleClientSecret!,
                          callbackUrl: googleCallbackUrl,
                        },
                      },
                    ]
                  : []),
                ...(appleConfigured
                  ? [
                      {
                        resolve: "@medusajs/medusa/auth-oidc",
                        id: "apple",
                        options: {
                          issuer: "https://appleid.apple.com",
                          client_id: appleClientId!,
                          client_secret: appleClientSecret!,
                          callback_url: appleCallbackUrl,
                        },
                      },
                    ]
                  : []),
              ],
            },
          },
        ]
      : []),
    ...(paymentProviders.length > 0
      ? [
          {
            resolve: "@medusajs/medusa/payment",
            options: { providers: paymentProviders },
          },
        ]
      : []),
    ...(resendConfigured
      ? [
          {
            resolve: "@medusajs/medusa/notification",
            options: {
              providers: [
                {
                  resolve: "./src/modules/luxe-resend",
                  id: "luxe-resend",
                  options: {
                    channels: ["email"],
                    api_key: resendApiKey,
                    from: resendFromEmail,
                  },
                },
              ],
            },
          },
        ]
      : []),
    {
      resolve: "./src/modules/luxe-search-history",
    },
    {
      resolve: "./src/modules/luxe-reviews",
    },
    {
      resolve: "./src/modules/luxe-wishlist",
    },
    {
      resolve: "./src/modules/luxe-looks",
    },
    {
      resolve: "./src/modules/luxe-storefront-settings",
    },
    {
      resolve: "./src/modules/luxe-customer-data-requests",
    },
    {
      resolve: "./src/modules/luxe-order-tracking",
    },
    {
      resolve: "./src/modules/luxe-media",
    },
    {
      resolve: "./src/modules/luxe-content-blocks",
    },
    {
      resolve: "./src/modules/luxe-consent",
    },
    {
      resolve: "./src/modules/luxe-marketing",
    },
    {
      resolve: "@medusajs/medusa/fulfillment",
      options: {
        providers: [
          {
            resolve: "@medusajs/medusa/fulfillment-manual",
            id: "manual",
          },
          {
            resolve: "./src/modules/luxe-manual-fulfillment",
            id: "manual",
          },
        ],
      },
    },
    {
      resolve: "@medusajs/medusa/file",
      options: {
        providers: [
          vercelBlobToken
            ? {
                resolve: "./src/modules/luxe-vercel-blob-file",
                id: "luxe-vercel-blob",
                options: {
                  token: vercelBlobToken,
                },
              }
            : {
                resolve: "@medusajs/medusa/file-local",
                id: "local",
                options: backendUrl ? { backend_url: `${backendUrl}/static` } : {},
              },
        ],
      },
    },
    {
      resolve: "@medusajs/medusa/search",
      options: {
        default_provider: meilisearchEnabled
          ? "meilisearch"
          : "search-postgres",
        providers: [
          {
            resolve: "@medusajs/medusa/search-postgres",
            id: "search-postgres",
          },
          ...(meilisearchEnabled
            ? [
                {
                  resolve:
                    "@rokmohar/medusa-plugin-meilisearch/providers/meilisearch",
                  id: "meilisearch",
                  options: {
                    config: {
                      host: meilisearchHost,
                      apiKey: meilisearchApiKey,
                    },
                  },
                },
              ]
            : []),
        ],
      },
    },
  ],
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    redisUrl: process.env.REDIS_URL,
    ...(useSslDb
      ? {
          databaseDriverOptions: {
            connection: {
              ssl: {
                rejectUnauthorized: false,
              },
            },
          },
        }
      : {}),
    http: {
      storeCors: process.env.STORE_CORS || storefrontBaseUrl,
      adminCors: process.env.ADMIN_CORS || backendUrl || storefrontBaseUrl,
      authCors:
        process.env.AUTH_CORS ||
        [storefrontBaseUrl, backendUrl].filter(Boolean).join(","),
      jwtSecret: process.env.JWT_SECRET,
      cookieSecret: process.env.COOKIE_SECRET,
    },
  },
});
