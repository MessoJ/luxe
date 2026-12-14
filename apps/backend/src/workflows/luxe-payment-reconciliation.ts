import type { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { authorizePaymentSessionStep } from "@medusajs/medusa/core-flows"
import { LUXE_DARAJA_PROVIDER_ID } from "../modules/luxe-daraja/constants"
import { LUXE_PAYSTACK_PROVIDER_ID } from "../modules/luxe-paystack/constants"

const supportedProviderIds = new Set([
  LUXE_DARAJA_PROVIDER_ID,
  LUXE_PAYSTACK_PROVIDER_ID,
])

const validateReconciliationSessionStep = createStep(
  "validate-reconciliation-session",
  async (
    input: { session_id: string },
    { container }: { container: MedusaContainer },
  ) => {
    const paymentModule = container.resolve(Modules.PAYMENT)
    const session = await paymentModule.retrievePaymentSession(input.session_id)

    if (!supportedProviderIds.has(session.provider_id)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "This payment provider is not available for Luxe reconciliation.",
      )
    }

    if (!new Set(["pending", "pending_authorization"]).has(session.status)) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Only pending payment sessions can be reconciled.",
      )
    }

    return new StepResponse({ id: session.id })
  },
)

export const reconcileLuxePaymentWorkflow = createWorkflow(
  "reconcile-luxe-payment",
  function (input: { session_id: string }) {
    const session = validateReconciliationSessionStep(input)
    const payment = authorizePaymentSessionStep({ id: session.id, context: {} })
    return new WorkflowResponse({ payment })
  },
)
