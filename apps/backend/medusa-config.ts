import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { loadEnv, defineConfig, MedusaError } from "@medusajs/framework/utils";
import { LUXE_PAYSTACK_CONFIG_ID } from "./src/modules/luxe-paystack/constants";
import "./src/workflows/shipping-pricing-context";
import "./src/workflows/luxe-promotions";

loadEnv(process.env.NODE_ENV || "development", process.cwd());

const rootEnvPath = resolve(process.cwd(), "../../.env");
if (existsSync(rootEnvPath)) {
  process.loadEnvFile(rootEnvPath);
}

const meilisearchHost = process.env.MEILISEARCH_HOST;
const meilisearchApiKey = process.env.MEILISEARCH_API_KEY;
const backendUrl = process.env.BACKEND_URL?.replace(/\/+$/, "");
const meilisearchEnabled = process.env.TEST_TYPE !== "integration:http";
const paystackPublicKey = process.env.PAYSTACK_PUBLIC_KEY;
const paystackSecretKey = process.env.PAYSTACK_SECRET_KEY;

if (Boolean(paystackPublicKey) !== Boolean(paystackSecretKey)) {
  throw new MedusaError(
    MedusaError.Types.INVALID_DATA,
    "Both Paystack test keys must be configured together.",
  );
}

if (!meilisearchHost) {
  throw new MedusaError(
    MedusaError.Types.INVALID_DATA,
    "MEILISEARCH_HOST is required",
  );
}

if (!meilisearchApiKey) {
  throw new MedusaError(
    MedusaError.Types.INVALID_DATA,
    "MEILISEARCH_API_KEY is required",
  );
}

module.exports = defineConfig({
  plugins: [
    {
      resolve: "@rokmohar/medusa-plugin-meilisearch",
      options: {},
    },
  ],
  modules: [
    ...(paystackPublicKey && paystackSecretKey
      ? [
          {
            resolve: "@medusajs/medusa/payment",
            options: {
              providers: [
                {
                  resolve: "./src/modules/luxe-paystack",
                  id: LUXE_PAYSTACK_CONFIG_ID,
                  options: {
                    publicKey: paystackPublicKey,
                    secretKey: paystackSecretKey,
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
          {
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
    http: {
      storeCors: process.env.STORE_CORS!,
      adminCors: process.env.ADMIN_CORS!,
      authCors: process.env.AUTH_CORS!,
      jwtSecret: process.env.JWT_SECRET,
      cookieSecret: process.env.COOKIE_SECRET,
    },
  },
});
