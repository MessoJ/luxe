import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { reconcileLuxePaymentWorkflow } from "../../../../../workflows/luxe-payment-reconciliation"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const sessionId = req.params.id
  const { result } = await reconcileLuxePaymentWorkflow(req.scope).run({
    input: { session_id: sessionId },
  })
  const paymentModule = req.scope.resolve(Modules.PAYMENT)
  const refreshed = await paymentModule.retrievePaymentSession(sessionId)
  const payment = result.payment

  res.json({
    payment_session: {
      id: refreshed.id,
      provider_id: refreshed.provider_id,
      status: refreshed.status,
      amount: refreshed.amount,
      currency_code: refreshed.currency_code,
      created_at: refreshed.created_at,
      updated_at: refreshed.updated_at,
    },
    payment_id: payment?.id ?? null,
  })
}
