import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { LUXE_DARAJA_PROVIDER_ID } from "../../../modules/luxe-daraja/constants"
import { LUXE_PAYSTACK_PROVIDER_ID } from "../../../modules/luxe-paystack/constants"

const providerIds = [LUXE_DARAJA_PROVIDER_ID, LUXE_PAYSTACK_PROVIDER_ID]

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const paymentModule = req.scope.resolve(Modules.PAYMENT)
  const sessions = await paymentModule.listPaymentSessions(
    { provider_id: providerIds },
    { take: 100 },
  )

  res.json({
    payment_sessions: sessions
      .sort(
        (left, right) =>
          new Date(right.created_at).getTime() -
          new Date(left.created_at).getTime(),
      )
      .map((session) => ({
        id: session.id,
        provider_id: session.provider_id,
        status: session.status,
        amount: session.amount,
        currency_code: session.currency_code,
        created_at: session.created_at,
        updated_at: session.updated_at,
      })),
  })
}
