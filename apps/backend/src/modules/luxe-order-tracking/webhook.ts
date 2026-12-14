import { createHmac, timingSafeEqual } from "node:crypto"

export type CourierProvider = "mtaani" | "fargo"

export function isCourierProvider(value: string): value is CourierProvider {
  return value === "mtaani" || value === "fargo"
}

export function verifyCourierWebhookSignature(
  rawBody: Buffer,
  signatureHeader: string | string[] | undefined,
  secret: string,
): boolean {
  const signature = Array.isArray(signatureHeader)
    ? signatureHeader[0]
    : signatureHeader
  const normalized = signature?.replace(/^sha256=/i, "")

  if (!normalized || !/^[a-f0-9]{64}$/i.test(normalized)) {
    return false
  }

  const received = Buffer.from(normalized, "hex")
  const expected = createHmac("sha256", secret).update(rawBody).digest()

  return (
    received.length === expected.length && timingSafeEqual(received, expected)
  )
}
