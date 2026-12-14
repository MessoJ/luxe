import { MedusaError } from "@medusajs/framework/utils"
import { LUXE_DARAJA_PROVIDER_ID } from "../../modules/luxe-daraja/constants"
import { getSharedDarajaProvider } from "../../modules/luxe-daraja/config"

export async function assertDarajaCartPaymentConfirmed(cart: {
  payment_collection?: {
    payment_sessions?: Array<{
      provider_id: string
      data?: Record<string, unknown> | null
    }> | null
  } | null
}) {
  const paymentSession = cart.payment_collection?.payment_sessions?.find(
    (session) => session.provider_id === LUXE_DARAJA_PROVIDER_ID,
  )

  if (!paymentSession) {
    return
  }

  const daraja = getSharedDarajaProvider()
  if (!daraja) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "M-Pesa is not configured.",
    )
  }

  const status = await daraja.checkTransactionStatus(
    paymentSession.data ?? undefined,
  )

  if (status !== "captured") {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Approve the M-Pesa prompt on your phone before placing the order.",
    )
  }
}

