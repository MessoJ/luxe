import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { LUXE_DARAJA_PROVIDER_ID } from "../../../../../modules/luxe-daraja/constants"
import { getSharedDarajaProvider } from "../../../../../modules/luxe-daraja/config"

type CartPaymentSession = {
  id: string
  provider_id: string
  status?: string
  data?: Record<string, unknown> | null
}

type CartRow = {
  id: string
  completed_at?: string | null
  payment_collection?: {
    payment_sessions?: CartPaymentSession[] | null
  } | null
}

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const logger = req.scope.resolve(ContainerRegistrationKeys.LOGGER)

  const { data: carts } = await query.graph({
    entity: "cart",
    filters: { id: req.params.cart_id },
    fields: ["id", "completed_at", "payment_collection.payment_sessions.*"],
  })

  const cart = (carts as CartRow[])[0]
  if (!cart) {
    res.status(404).json({ message: "Cart not found." })
    return
  }

  const sessions = cart.payment_collection?.payment_sessions ?? []
  const darajaSession =
    sessions.find(
      (session) =>
        session.provider_id === LUXE_DARAJA_PROVIDER_ID &&
        ["pending", "pending_authorization", "authorized", "captured"].includes(
          String(session.status),
        ),
    ) ??
    sessions.find((session) => session.provider_id === LUXE_DARAJA_PROVIDER_ID)

  if (!darajaSession) {
    res.status(400).json({ message: "No M-Pesa payment for this cart." })
    return
  }

  const daraja = getSharedDarajaProvider()
  if (!daraja) {
    res.status(503).json({ message: "M-Pesa is not configured." })
    return
  }

  try {
    const status = await daraja.checkTransactionStatus(
      darajaSession.data ?? undefined,
    )
    res.status(200).json({ status })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    logger.warn(
      `Failed to query Safaricom M-Pesa status for cart ${cart.id}: ${message}`,
    )
    res.status(200).json({ status: "pending", retry: true })
  }
}
