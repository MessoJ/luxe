import { updateCartWorkflow } from "@medusajs/medusa/core-flows"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import {
  GUEST_EMAIL_CHALLENGE_KEY,
  GUEST_EMAIL_VERIFICATION_KEY,
  GUEST_EMAIL_VERIFICATION_TTL_MS,
  createGuestEmailVerification,
  isEmailChallenge,
  normalizeEmail,
  verifyGuestEmailToken,
} from "../../../lib/guest-email-verification"

const confirmationSchema = z.object({
  cart_id: z.string().min(1),
  token: z.string().min(32).max(128),
})

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const parsed = confirmationSchema.safeParse(req.body)
  if (!parsed.success) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      parsed.error.message,
    )
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: carts } = await query.graph({
    entity: "cart",
    fields: [
      "id",
      "email",
      "customer.has_account",
      "region_id",
      "metadata",
      "completed_at",
    ],
    filters: { id: parsed.data.cart_id },
  })
  const cart = carts[0]
  if (
    !cart ||
    cart.customer?.has_account ||
    cart.completed_at ||
    !cart.email
  ) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "The guest verification link is invalid or expired.",
    )
  }

  const metadata = { ...(cart.metadata ?? {}) }
  const challenge = metadata[GUEST_EMAIL_CHALLENGE_KEY]
  if (
    !isEmailChallenge(challenge) ||
    challenge.expires_at <= Date.now() ||
    normalizeEmail(cart.email) !== challenge.email ||
    !verifyGuestEmailToken(challenge.token_hash, parsed.data.token)
  ) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "The guest verification link is invalid or expired.",
    )
  }

  metadata[GUEST_EMAIL_CHALLENGE_KEY] = null
  metadata[GUEST_EMAIL_VERIFICATION_KEY] = createGuestEmailVerification(
    cart.id,
    challenge.email,
    Date.now() + GUEST_EMAIL_VERIFICATION_TTL_MS,
  )

  await updateCartWorkflow(req.scope).run({
    input: {
      id: cart.id,
      region_id: cart.region_id ?? undefined,
      metadata,
    },
  })

  res.status(200).json({ verified: true })
}
