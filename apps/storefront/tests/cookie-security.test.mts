import assert from "node:assert/strict"
import test from "node:test"
import {
  resolveCheckoutCallbackOrigin,
  resolveSecureCookieFlag,
} from "../src/lib/util/cookie-security.ts"

test("returns true for HTTPS reverse-proxy production requests", () => {
  assert.equal(
    resolveSecureCookieFlag({
      forwardedProto: "https, http",
      host: "luxeandlace.co.ke",
      baseUrl: "https://luxeandlace.co.ke",
      nodeEnv: "production",
    }),
    true
  )
})

test("returns false for plain HTTP LAN requests under next start (NODE_ENV=production)", () => {
  assert.equal(
    resolveSecureCookieFlag({
      origin: "http://192.168.18.9:18000",
      host: "192.168.18.9:18000",
      baseUrl: "http://192.168.18.9:18000",
      nodeEnv: "production",
    }),
    false
  )
})

test("returns false when forwardedProto is explicitly http", () => {
  assert.equal(
    resolveSecureCookieFlag({
      forwardedProto: "http",
      host: "192.168.18.9:18000",
      baseUrl: "https://luxeandlace.co.ke",
      nodeEnv: "production",
    }),
    false
  )
})

test("returns false for private IP host without origin/proto headers in LAN HTTP mode", () => {
  assert.equal(
    resolveSecureCookieFlag({
      host: "192.168.18.9:18000",
      baseUrl: "http://192.168.18.9:18000",
      nodeEnv: "production",
    }),
    false
  )
  assert.equal(
    resolveSecureCookieFlag({
      host: "10.0.0.42:18000",
      baseUrl: "",
      nodeEnv: "production",
    }),
    false
  )
  assert.equal(
    resolveSecureCookieFlag({
      host: "172.20.10.2:18000",
      baseUrl: "",
      nodeEnv: "production",
    }),
    false
  )
})

test("returns true for HTTPS origin even in non-production", () => {
  assert.equal(
    resolveSecureCookieFlag({
      origin: "https://preview.luxeandlace.co.ke",
      host: "preview.luxeandlace.co.ke",
      nodeEnv: "development",
    }),
    true
  )
})

test("returns true for public domain production fallback without http baseUrl", () => {
  assert.equal(
    resolveSecureCookieFlag({
      host: "luxeandlace.co.ke",
      baseUrl: "https://luxeandlace.co.ke",
      nodeEnv: "production",
    }),
    true
  )
})

test("resolveCheckoutCallbackOrigin prefers active localhost HTTP request over LAN fallback", () => {
  assert.deepEqual(
    resolveCheckoutCallbackOrigin({
      origin: "http://localhost:18000",
      host: "localhost:18000",
      fallbackOrigin: "http://192.168.18.9:18000",
    }),
    { origin: "http://localhost:18000" }
  )
})

test("resolveCheckoutCallbackOrigin allows private LAN HTTP IP for Paystack callbacks", () => {
  assert.deepEqual(
    resolveCheckoutCallbackOrigin({
      origin: "http://192.168.18.9:18000",
      host: "192.168.18.9:18000",
      fallbackOrigin: "http://192.168.18.9:18000",
    }),
    { origin: "http://192.168.18.9:18000" }
  )
})

test("resolveCheckoutCallbackOrigin allows HTTPS public domain", () => {
  assert.deepEqual(
    resolveCheckoutCallbackOrigin({
      forwardedProto: "https",
      forwardedHost: "luxeandlace.co.ke",
      fallbackOrigin: "https://luxeandlace.co.ke",
    }),
    { origin: "https://luxeandlace.co.ke" }
  )
})

test("resolveCheckoutCallbackOrigin rejects plain HTTP public domain", () => {
  assert.deepEqual(
    resolveCheckoutCallbackOrigin({
      origin: "http://luxeandlace.co.ke",
      host: "luxeandlace.co.ke",
      fallbackOrigin: "http://luxeandlace.co.ke",
    }),
    { error: "Secure checkout is unavailable for this storefront URL." }
  )
})
