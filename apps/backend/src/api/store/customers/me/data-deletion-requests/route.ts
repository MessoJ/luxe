import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  LUXE_CUSTOMER_DATA_REQUESTS_MODULE,
} from "../../../../../modules/luxe-customer-data-requests/constants"
import type LuxeCustomerDataRequestsService from "../../../../../modules/luxe-customer-data-requests/service"
import { createCustomerDataDeletionRequestWorkflow } from "../../../../../workflows/luxe-customer-data-requests"
import { dispatchAdminWhatsAppAlert } from "../../../../../lib/luxe-whatsapp-alerts"

export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const { result } = await createCustomerDataDeletionRequestWorkflow(
    req.scope,
  ).run({
    input: { customer_id: req.auth_context.actor_id },
  })

  try {
    await dispatchAdminWhatsAppAlert(req.scope, {
      event_type: "data_deletion_request",
      severity: "urgent",
      title: "Customer data deletion request submitted",
      summary: `Customer ID: ${req.auth_context.actor_id} · Request ID: ${result.request.id}`,
      next_action_label: "Review privacy request",
      next_action_path: "/customer-data-deletion-requests",
    })
  } catch {
    // Non-blocking WhatsApp notification
  }

  res.status(201).json({ request: result.request })
}

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const service = req.scope.resolve<LuxeCustomerDataRequestsService>(
    LUXE_CUSTOMER_DATA_REQUESTS_MODULE,
  )
  const requests = await service.listCustomerDataRequests({
    customer_id: req.auth_context.actor_id,
  })
  const request = requests
    .sort(
      (left, right) =>
        new Date(right.created_at).getTime() -
        new Date(left.created_at).getTime(),
    )
    .at(0)
  res.json({
    request: request
      ? {
          id: request.id,
          status: request.status,
          created_at: request.created_at,
          resolved_at: request.resolved_at,
        }
      : null,
  })
}
