import type { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"
import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { LUXE_CUSTOMER_DATA_REQUESTS_MODULE } from "../modules/luxe-customer-data-requests/constants"
import type LuxeCustomerDataRequestsService from "../modules/luxe-customer-data-requests/service"
import {
  canTransitionCustomerDataRequest,
  type CustomerDataRequestStatus,
} from "../modules/luxe-customer-data-requests/validation"

const createRequestStep = createStep(
  "create-request",
  async (
    input: { customer_id: string },
    { container }: { container: MedusaContainer },
  ) => {
    const service = container.resolve<LuxeCustomerDataRequestsService>(
      LUXE_CUSTOMER_DATA_REQUESTS_MODULE,
    )
    const openRequests = await service.listCustomerDataRequests({
      customer_id: input.customer_id,
    })
    const existing = openRequests.find((request) =>
      ["pending", "in_review"].includes(request.status),
    )
    if (existing) {
      return new StepResponse(existing)
    }

    const created = await service.createCustomerDataRequests(input)
    return new StepResponse(created, { id: created.id })
  },
  async (
    compensation: { id: string } | undefined,
    { container }: { container: MedusaContainer },
  ) => {
    if (compensation) {
      const service = container.resolve<LuxeCustomerDataRequestsService>(
        LUXE_CUSTOMER_DATA_REQUESTS_MODULE,
      )
      await service.deleteCustomerDataRequests(compensation.id)
    }
  },
)

export const createCustomerDataDeletionRequestWorkflow = createWorkflow(
  "create-customer-data-deletion-request",
  function (input: { customer_id: string }) {
    const request = createRequestStep(input)
    return new WorkflowResponse({ request })
  },
)

const resolveRequestStep = createStep(
  "resolve-request",
  async (
    input: {
      id: string
      status: Exclude<CustomerDataRequestStatus, "pending">
      reviewed_by: string
      resolution_note: string
    },
    { container }: { container: MedusaContainer },
  ) => {
    const service = container.resolve<LuxeCustomerDataRequestsService>(
      LUXE_CUSTOMER_DATA_REQUESTS_MODULE,
    )
    const current = await service.retrieveCustomerDataRequest(input.id)
    if (
      !canTransitionCustomerDataRequest(
        current.status as CustomerDataRequestStatus,
        input.status,
      )
    ) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "A request in " +
          current.status +
          " cannot move to " +
          input.status +
          ".",
      )
    }

    const [updated] = await service.updateCustomerDataRequests({
      selector: { id: input.id },
      data: {
        status: input.status,
        reviewed_by: input.reviewed_by,
        resolution_note: input.resolution_note,
        resolved_at:
          input.status === "completed" || input.status === "rejected"
            ? new Date()
            : null,
      },
    })
    return new StepResponse(updated, { id: current.id, current })
  },
  async (
    compensation:
      | {
          id: string
          current: Awaited<
            ReturnType<LuxeCustomerDataRequestsService["retrieveCustomerDataRequest"]>
          >
        }
      | undefined,
    { container }: { container: MedusaContainer },
  ) => {
    if (compensation) {
      const service = container.resolve<LuxeCustomerDataRequestsService>(
        LUXE_CUSTOMER_DATA_REQUESTS_MODULE,
      )
      await service.updateCustomerDataRequests({
        selector: { id: compensation.id },
        data: {
          status: compensation.current.status,
          reviewed_by: compensation.current.reviewed_by,
          resolution_note: compensation.current.resolution_note,
          resolved_at: compensation.current.resolved_at,
        },
      })
    }
  },
)

export const resolveCustomerDataDeletionRequestWorkflow = createWorkflow(
  "resolve-customer-data-deletion-request",
  function (input: {
    id: string
    status: Exclude<CustomerDataRequestStatus, "pending">
    reviewed_by: string
    resolution_note: string
  }) {
    const request = resolveRequestStep(input)
    return new WorkflowResponse({ request })
  },
)
