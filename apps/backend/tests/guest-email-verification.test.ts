import { afterEach, describe, expect, it, vi } from "vitest"
import {
  GUEST_EMAIL_VERIFICATION_KEY,
  createGuestEmailToken,
  createGuestEmailVerification,
  hashGuestEmailToken,
  isGuestEmailVerified,
  sendGuestEmailVerification,
  verifyGuestEmailToken,
} from "../src/lib/guest-email-verification"

const originalEnvironment = {
  jwtSecret: process.env.JWT_SECRET,
  resendApiKey: process.env.RESEND_API_KEY,
  resendFromEmail: process.env.RESEND_FROM_EMAIL,
}

afterEach(() => {
  for (const [key, value] of Object.entries({
    JWT_SECRET: originalEnvironment.jwtSecret,
    RESEND_API_KEY: originalEnvironment.resendApiKey,
    RESEND_FROM_EMAIL: originalEnvironment.resendFromEmail,
  })) {
    if (value === undefined) {
      delete process.env[key]
    } else {
      process.env[key] = value
    }
  }
  vi.unstubAllGlobals()
})

describe("guest email verification", () => {
  it("binds a signed verification proof to one cart, email, and expiry", () => {
    process.env.JWT_SECRET = "test-jwt-secret"
    const expiresAt = Date.now() + 60_000
    const proof = createGuestEmailVerification(
      "cart_guest",
      " Guest@Example.test ",
      expiresAt,
    )
    const metadata = { [GUEST_EMAIL_VERIFICATION_KEY]: proof }

    expect(
      isGuestEmailVerified(
        "cart_guest",
        "guest@example.test",
        metadata,
      ),
    ).toBe(true)
    expect(
      isGuestEmailVerified(
        "cart_other",
        "guest@example.test",
        metadata,
      ),
    ).toBe(false)
    expect(
      isGuestEmailVerified(
        "cart_guest",
        "other@example.test",
        metadata,
      ),
    ).toBe(false)
    expect(
      isGuestEmailVerified(
        "cart_guest",
        "guest@example.test",
        metadata,
        expiresAt,
      ),
    ).toBe(false)
  })

  it("hashes and compares the one-time token without storing it in plaintext", () => {
    const token = createGuestEmailToken()
    const tokenHash = hashGuestEmailToken(token)

    expect(tokenHash).not.toContain(token)
    expect(verifyGuestEmailToken(tokenHash, token)).toBe(true)
    expect(verifyGuestEmailToken(tokenHash, `${token}x`)).toBe(false)
  })

  it("sends a verification email through the configured Resend API", async () => {
    process.env.RESEND_API_KEY = "test-resend-key"
    process.env.RESEND_FROM_EMAIL = "verify@example.test"
    const request = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: "email_test" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    )
    vi.stubGlobal("fetch", request)

    await sendGuestEmailVerification(
      "guest@example.test",
      "https://store.example.test/verify-guest-email?token=secret",
    )

    expect(request).toHaveBeenCalledTimes(1)
    expect(request.mock.calls[0]?.[0]).toBe("https://api.resend.com/emails")
    const options = request.mock.calls[0]?.[1] as RequestInit
    expect(options.method).toBe("POST")
    expect(options.headers).toMatchObject({
      Authorization: "Bearer test-resend-key",
    })
    expect(JSON.parse(String(options.body))).toMatchObject({
      from: "verify@example.test",
      to: ["guest@example.test"],
    })
  })

  it("surfaces Resend delivery failures", async () => {
    process.env.RESEND_API_KEY = "test-resend-key"
    process.env.RESEND_FROM_EMAIL = "verify@example.test"
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(null, { status: 503 })),
    )

    await expect(
      sendGuestEmailVerification(
        "guest@example.test",
        "https://store.example.test/verify-guest-email?token=secret",
      ),
    ).rejects.toThrow("HTTP 503")
  })
})
