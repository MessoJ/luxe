import {
  cancelOrderWorkflow,
  refundPaymentsWorkflow,
  type RefundPaymentsWorkflowInput,
} from "@medusajs/medusa/core-flows";
import {
  ContainerRegistrationKeys,
  MathBN,
  MedusaError,
} from "@medusajs/framework/utils";
import type { MedusaContainer } from "@medusajs/framework/types";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";

const validateOrderAndPrepareRefund = createStep(
  "validate-order-and-prepare-refund",
  async (
    { orderId }: { orderId: string },
    { container }: { container: MedusaContainer },
  ) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY);
    const { data: orders } = await query.graph({
      entity: "order",
      filters: { id: orderId },
      fields: [
        "id",
        "status",
        "fulfillments.canceled_at",
        "payment_collections.payments.id",
        "payment_collections.payments.refunds.amount",
        "payment_collections.payments.captures.id",
        "payment_collections.payments.captures.amount",
      ],
    });
    const order = orders[0];

    if (!order) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Order "${orderId}" was not found.`,
      );
    }

    if (order.status === "canceled") {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "This order has already been canceled.",
      );
    }

    if (order.status === "completed") {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Completed orders cannot be canceled. Use the returns process.",
      );
    }

    if (
      order.fulfillments?.some(
        (fulfillment) => fulfillment && !fulfillment.canceled_at,
      )
    ) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Orders with active fulfillments cannot be canceled. Use the returns process for fulfilled orders.",
      );
    }

    const refundInputs: RefundPaymentsWorkflowInput = [];
    const paymentCollections = (order.payment_collections ?? []).filter(
      (collection) => collection !== null,
    );
    for (const collection of paymentCollections) {
      for (const payment of (collection.payments ?? []).filter(
        (entry) => entry !== null,
      )) {
        const captures = (payment.captures ?? []).filter(
          (capture) => capture !== null,
        );
        if (!captures.length) {
          continue;
        }

        const refunds = (payment.refunds ?? []).filter(
          (refund) => refund !== null,
        );
        const capturedAmount = captures.reduce(
          (total, capture) => MathBN.sum(total, capture.amount),
          MathBN.convert(0),
        );
        const refundedAmount = refunds.reduce(
          (total, refund) => MathBN.sum(total, refund.amount),
          MathBN.convert(0),
        );
        const amountToRefund = MathBN.sub(capturedAmount, refundedAmount);
        if (MathBN.gt(amountToRefund, 0)) {
          refundInputs.push({
            payment_id: payment.id,
            amount: amountToRefund,
          });
        }
      }
    }

    return new StepResponse({
      orderId,
      expectedRefundPaymentIds: refundInputs.map(
        ({ payment_id }) => payment_id,
      ),
      refundInputs,
    });
  },
);

const requireSuccessfulRefunds = createStep(
  "require-successful-refunds",
  ({
    expectedRefundPaymentIds,
    refundedPaymentIds,
  }: {
    expectedRefundPaymentIds: string[];
    refundedPaymentIds: string[];
  }) => {
    const refunded = new Set(refundedPaymentIds);
    if (
      expectedRefundPaymentIds.some((paymentId) => !refunded.has(paymentId))
    ) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "A captured payment refund failed. The order was not canceled; check the payment provider and try again.",
      );
    }

    return new StepResponse();
  },
);

export const cancelOrderWithRefundWorkflow = createWorkflow(
  "cancel-order-with-refund",
  (input: { order_id: string; canceled_by?: string }) => {
    const validatedOrder = validateOrderAndPrepareRefund({
      orderId: input.order_id,
    });
    const refundInputs = transform(
      { validatedOrder, input },
      ({ validatedOrder, input }) =>
        validatedOrder.refundInputs.map((refundInput) => ({
          ...refundInput,
          created_by: input.canceled_by,
        })),
    );
    const refundedPayments = refundPaymentsWorkflow.runAsStep({
      input: refundInputs,
    });
    const refundedPaymentIds = transform(
      { refundedPayments },
      ({ refundedPayments }) => refundedPayments.map((payment) => payment.id),
    );

    requireSuccessfulRefunds({
      expectedRefundPaymentIds: validatedOrder.expectedRefundPaymentIds,
      refundedPaymentIds,
    });
    cancelOrderWorkflow.runAsStep({ input });

    return new WorkflowResponse(undefined);
  },
);
