const { isIP } = require("node:net")
const checkEnvVariables = require("./check-env-variables")
const withBundleAnalyzer = require("@next/bundle-analyzer")({
  enabled: process.env.ANALYZE === "true",
})

checkEnvVariables()

/**
 * Medusa Cloud-related environment variables
 */
const S3_HOSTNAME = process.env.MEDUSA_CLOUD_S3_HOSTNAME
const S3_PATHNAME = process.env.MEDUSA_CLOUD_S3_PATHNAME
const MEDUSA_BACKEND_URL = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL
  ? new URL(process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL)
  : null
const MEDUSA_BACKEND_HOSTNAME = MEDUSA_BACKEND_URL?.hostname.replace(
  /^\[|\]$/g,
  "",
)
const MEDUSA_BACKEND_IPV4 = MEDUSA_BACKEND_HOSTNAME
  ?.split(".")
  .map(Number)
const ALLOW_LOCAL_IMAGE_SOURCE =
  MEDUSA_BACKEND_HOSTNAME === "localhost" ||
  MEDUSA_BACKEND_HOSTNAME === "127.0.0.1" ||
  (MEDUSA_BACKEND_HOSTNAME &&
    isIP(MEDUSA_BACKEND_HOSTNAME) === 4 &&
    (MEDUSA_BACKEND_IPV4?.[0] === 10 ||
      (MEDUSA_BACKEND_IPV4?.[0] === 192 && MEDUSA_BACKEND_IPV4[1] === 168) ||
      (MEDUSA_BACKEND_IPV4?.[0] === 172 &&
        MEDUSA_BACKEND_IPV4[1] >= 16 &&
        MEDUSA_BACKEND_IPV4[1] <= 31)))

/**
 * @type {import('next').NextConfig}
 */
const nextConfig = {
  reactStrictMode: true,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [{ key: "Link", value: '</.well-known/ucp>; rel="ucp"' }],
      },
      {
        source: "/:countryCode/products/:handle",
        headers: [{ key: "Vary", value: "Accept" }],
      },
    ]
  },
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/:countryCode/products/:handle([^/.]+).md",
          destination: "/:countryCode/products/:handle/markdown",
        },
        {
          source: "/:countryCode/products/:handle([^/.]+)",
          has: [{ type: "header", key: "accept", value: ".*text/markdown.*" }],
          destination: "/:countryCode/products/:handle/markdown",
        },
      ],
    }
  },
  logging: {
    fetches: {
      fullUrl: true,
    },
  },
  images: {
    dangerouslyAllowLocalIP: Boolean(ALLOW_LOCAL_IMAGE_SOURCE),
    remotePatterns: [
      ...(MEDUSA_BACKEND_URL
        ? [
            {
              protocol: MEDUSA_BACKEND_URL.protocol.slice(0, -1),
              hostname: MEDUSA_BACKEND_URL.hostname,
              port: MEDUSA_BACKEND_URL.port,
              pathname: "/static/**",
              search: "",
            },
          ]
        : []),
      {
        protocol: "https",
        hostname: "*.public.blob.vercel-storage.com",
      },
      {
        protocol: "https",
        hostname: "*.s3.*.amazonaws.com",
      },
      {
        protocol: "https",
        hostname: "*.s3.amazonaws.com",
      },
      ...(S3_HOSTNAME && S3_PATHNAME
        ? [
            {
              protocol: "https",
              hostname: S3_HOSTNAME,
              pathname: S3_PATHNAME,
            },
          ]
        : []),
    ],
  },
}

module.exports = withBundleAnalyzer(nextConfig)
