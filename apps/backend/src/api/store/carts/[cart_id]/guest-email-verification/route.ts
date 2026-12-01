import { updateCartWorkflow } from "@medusajs/medusa/core-flows"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import {
  GUEST_EMAIL_CHALLENGE_KEY,
  GUEST_EMAIL_CHALLENGE_TTL_MS,
  createGuestEmailToken,
  hashGuestEmailToken,
  isEmailChallenge,
  normalizeEmail,
  sendGuestEmailVerification,
} from "../../../../../lib/guest-email-verification"

const requestSchema = z.object({
  email: z.string().email().max(254),
})

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const parsed = requestSchema.safeParse(req.body)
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
    filters: { id: req.params.cart_id },
  })
  const cart = carts[0]
  if (!cart) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Cart "${req.params.cart_id}" was not found.`,
    )
  }
  if (cart.customer?.has_account || cart.completed_at) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Guest email verification is only available for an active guest cart.",
    )
  }

  const email = normalizeEmail(parsed.data.email)
  if (!cart.email || normalizeEmail(cart.email) !== email) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Verify the email address currently saved on this cart.",
    )
  }

  const storefrontUrl = process.env.STOREFRONT_URL
  if (!storefrontUrl) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "STOREFRONT_URL is required for guest email verification.",
    )
  }
  if (!process.env.JWT_SECRET) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "JWT_SECRET is required for guest email verification.",
    )
  }

  const now = Date.now()
  const previousChallenge =
    cart.metadata?.[GUEST_EMAIL_CHALLENGE_KEY]
  if (
    isEmailChallenge(previousChallenge) &&
    now - previousChallenge.requested_at < 60_000
  ) {
    res.status(429).json({
      message: "Wait one minute before requesting another verification email.",
    })
    return
  }

  const token = createGuestEmailToken()
  const challenge = {
    email,
    token_hash: hashGuestEmailToken(token),
    expires_at: now + GUEST_EMAIL_CHALLENGE_TTL_MS,
    requested_at: now,
  }
  const metadata = {
    ...(cart.metadata ?? {}),
    [GUEST_EMAIL_CHALLENGE_KEY]: challenge,
  }
  const regionId = cart.region_id ?? undefined

  await updateCartWorkflow(req.scope).run({
    input: {
      id: cart.id,
      region_id: regionId,
      metadata,
    },
  })

  const verificationUrl = new URL("/verify-guest-email", storefrontUrl)
  verificationUrl.searchParams.set("cart_id", cart.id)
  verificationUrl.searchParams.set("token", token)

  try {
    await sendGuestEmailVerification(email, verificationUrl.toString())
  } catch (error) {
    const restoredMetadata: Record<string, unknown> = {
      ...(cart.metadata ?? {}),
    }
    await updateCartWorkflow(req.scope).run({
      input: {
        id: cart.id,
        region_id: regionId,
        metadata: restoredMetadata,
      },
    })
    throw error
  }

  res.status(202).json({ message: "Guest email verification sent." })
}
