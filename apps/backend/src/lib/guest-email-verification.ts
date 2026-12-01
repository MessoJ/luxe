import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto"
import { MedusaError } from "@medusajs/framework/utils"

export const GUEST_EMAIL_CHALLENGE_KEY = "luxe_guest_email_challenge"
export const GUEST_EMAIL_VERIFICATION_KEY = "luxe_guest_email_verification"
export const GUEST_EMAIL_CHALLENGE_TTL_MS = 30 * 60 * 1000
export const GUEST_EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000

type EmailChallenge = {
  email: string
  token_hash: string
  expires_at: number
  requested_at: number
}

type EmailVerification = {
  email: string
  expires_at: number
  signature: string
}

export type GuestCartMetadata = Record<string, unknown> | null | undefined

function isEmailVerification(value: unknown): value is EmailVerification {
  if (!value || typeof value !== "object") {
    return false
  }

  return (
    "email" in value &&
    typeof value.email === "string" &&
    "expires_at" in value &&
    typeof value.expires_at === "number" &&
    Number.isFinite(value.expires_at) &&
    "signature" in value &&
    typeof value.signature === "string"
  )
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export function createGuestEmailToken(): string {
  return randomBytes(32).toString("base64url")
}

export function hashGuestEmailToken(token: string): string {
  return createHash("sha256").update(token).digest("hex")
}

export function createGuestEmailVerification(
  cartId: string,
  email: string,
  expiresAt: number,
): EmailVerification {
  const secret = process.env.JWT_SECRET
  if (!secret) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "JWT_SECRET is required for guest email verification.",
    )
  }

  const normalizedEmail = normalizeEmail(email)
  const payload = `${cartId}\n${normalizedEmail}\n${expiresAt}`
  return {
    email: normalizedEmail,
    expires_at: expiresAt,
    signature: createHmac("sha256", secret).update(payload).digest("hex"),
  }
}

export function isGuestEmailVerified(
  cartId: string,
  email: string | null | undefined,
  metadata: GuestCartMetadata,
  now = Date.now(),
): boolean {
  if (!email || !metadata || typeof metadata !== "object") {
    return false
  }

  const verification = metadata[GUEST_EMAIL_VERIFICATION_KEY]
  if (!isEmailVerification(verification)) {
    return false
  }

  if (
    verification.expires_at <= now ||
    normalizeEmail(email) !== verification.email
  ) {
    return false
  }

  const expected = createGuestEmailVerification(
    cartId,
    verification.email,
    verification.expires_at,
  )

  const expectedSignature = Buffer.from(expected.signature, "hex")
  const suppliedSignature = Buffer.from(verification.signature, "hex")
  return (
    expectedSignature.length === suppliedSignature.length &&
    timingSafeEqual(expectedSignature, suppliedSignature)
  )
}

export function isEmailChallenge(value: unknown): value is EmailChallenge {
  if (!value || typeof value !== "object") {
    return false
  }

  return (
    "email" in value &&
    typeof value.email === "string" &&
    "token_hash" in value &&
    typeof value.token_hash === "string" &&
    "expires_at" in value &&
    typeof value.expires_at === "number" &&
    Number.isFinite(value.expires_at) &&
    "requested_at" in value &&
    typeof value.requested_at === "number" &&
    Number.isFinite(value.requested_at)
  )
}

export async function sendGuestEmailVerification(
  email: string,
  verificationUrl: string,
): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY
  const from = process.env.RESEND_FROM_EMAIL
  if (!apiKey || !from) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Resend email delivery is not configured.",
    )
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [email],
      subject: "Verify your Luxe & Lace email",
      text: `Verify your email for the WELCOME10 offer: ${verificationUrl}\n\nThis link expires in 30 minutes.`,
      html: `<p>Verify your email for the WELCOME10 offer:</p><p><a href="${verificationUrl}">Verify email</a></p><p>This link expires in 30 minutes.</p>`,
    }),
  })

  if (!response.ok) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `Resend rejected the guest verification email (HTTP ${response.status}).`,
    )
  }

  const result: unknown = await response.json()
  if (
    !result ||
    typeof result !== "object" ||
    !("id" in result) ||
    typeof result.id !== "string"
  ) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Resend returned an invalid response for the guest verification email.",
    )
  }
}

export function verifyGuestEmailToken(
  expectedHash: string,
  token: string,
): boolean {
  const expected = Buffer.from(expectedHash, "hex")
  const actual = Buffer.from(hashGuestEmailToken(token), "hex")
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}
