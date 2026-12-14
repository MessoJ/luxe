import type { MedusaContainer } from "@medusajs/framework/types"
import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  DEFAULT_CONSENT_POLICY_VERSION,
  LUXE_CONSENT_MODULE,
} from "../modules/luxe-consent/constants"
import type LuxeConsentService from "../modules/luxe-consent/service"

export type RecordConsentInput = {
  consent_id: string
  customer_id?: string | null
  essential: true
  analytics: boolean
  advertising: boolean
  policy_version?: string
  source?: string
}

type ConsentRecordRow = Awaited<
  ReturnType<LuxeConsentService["retrieveConsentRecord"]>
>

const recordConsentStep = createStep<
  RecordConsentInput,
  ConsentRecordRow,
  string
>(
  "record-luxe-consent",
  async (input, { container }: { container: MedusaContainer }) => {
    const service = container.resolve<LuxeConsentService>(LUXE_CONSENT_MODULE)
    const created = await service.createConsentRecords({
      consent_id: input.consent_id,
      customer_id: input.customer_id ?? null,
      essential: true,
      analytics: input.analytics,
      advertising: input.advertising,
      policy_version: input.policy_version || DEFAULT_CONSENT_POLICY_VERSION,
      source: input.source || "banner",
      recorded_at: new Date(),
    })
    return new StepResponse(created, created.id)
  },
  async (createdId, { container }: { container: MedusaContainer }) => {
    if (!createdId) return
    const service = container.resolve<LuxeConsentService>(LUXE_CONSENT_MODULE)
    await service.deleteConsentRecords(createdId)
  },
)

export const recordConsentWorkflow = createWorkflow(
  "record-luxe-consent",
  function (input: RecordConsentInput) {
    const record = recordConsentStep(input)
    return new WorkflowResponse({ record })
  },
)
