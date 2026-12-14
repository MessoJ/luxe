import type { MedusaContainer } from "@medusajs/framework/types";
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { emitEventStep } from "@medusajs/medusa/core-flows";
import {
  LUXE_ORDER_TRACKING_MODULE,
  type ShipmentEvent,
  type ShipmentStatus,
} from "../modules/luxe-order-tracking/constants";
import {
  hasShipmentEventId,
  isValidShipmentTransition,
} from "../modules/luxe-order-tracking/transitions";
import type LuxeOrderTrackingModuleService from "../modules/luxe-order-tracking/service";

export type ShipmentMutationInput = {
  order_id: string;
  status: ShipmentStatus;
  courier?: string | null;
  estimated_delivery_at?: string | null;
  source: ShipmentEvent["source"];
  event_id?: string | null;
};

type ShipmentRecord = Awaited<
  ReturnType<LuxeOrderTrackingModuleService["retrieveShipment"]>
>;
type ShipmentCompensation = {
  id: string;
  previous: ShipmentRecord | null;
};
type ShipmentStepResult = { shipment: ShipmentRecord; changed: boolean };

const updateShipmentStep = createStep<
  ShipmentMutationInput,
  ShipmentStepResult,
  ShipmentCompensation | undefined
>(
  "update-shipment",
  async (
    input: ShipmentMutationInput,
    { container }: { container: MedusaContainer },
  ) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY);
    const { data: orders } = await query.graph({
      entity: "order",
      fields: ["id"],
      filters: { id: input.order_id },
    });

    if (!orders[0]) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        "The order for this shipment could not be found.",
      );
    }

    const service = container.resolve<LuxeOrderTrackingModuleService>(
      LUXE_ORDER_TRACKING_MODULE,
    );
    const [existing] = await service.listShipments({
      order_id: input.order_id,
    });
    const milestones = existing?.events?.milestones;
    const currentEvents = Array.isArray(milestones)
      ? (milestones as ShipmentEvent[])
      : [];

    if (input.event_id && hasShipmentEventId(currentEvents, input.event_id)) {
      return new StepResponse({
        shipment: existing as ShipmentRecord,
        changed: false,
      });
    }

    if (!isValidShipmentTransition(existing?.status ?? null, input.status)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Shipment status must advance one stage at a time.",
      );
    }

    const courier =
      input.courier === undefined ? (existing?.courier ?? null) : input.courier;
    const estimatedDeliveryAt =
      input.estimated_delivery_at === undefined
        ? (existing?.estimated_delivery_at ?? null)
        : input.estimated_delivery_at;
    const changed =
      !existing ||
      existing.status !== input.status ||
      existing.courier !== courier ||
      existing.estimated_delivery_at !== estimatedDeliveryAt;

    if (!changed) {
      return new StepResponse({ shipment: existing, changed: false });
    }

    const event: ShipmentEvent = {
      event_id: input.event_id ?? null,
      status: input.status,
      source: input.source,
      courier,
      estimated_delivery_at: estimatedDeliveryAt,
      occurred_at: new Date().toISOString(),
    };
    const data = {
      order_id: input.order_id,
      status: input.status,
      courier,
      estimated_delivery_at: estimatedDeliveryAt,
      events: { milestones: [...currentEvents, event] },
    };

    if (!existing) {
      const [created] = await service.createShipments([data]);
      return new StepResponse(
        { shipment: created, changed: true },
        { id: created.id, previous: null },
      );
    }

    const updated = await service.updateShipments({
      id: existing.id,
      ...data,
    });
    return new StepResponse(
      { shipment: updated, changed: true },
      { id: updated.id, previous: existing },
    );
  },
  async (
    compensation: ShipmentCompensation | undefined,
    { container }: { container: MedusaContainer },
  ) => {
    if (!compensation) {
      return;
    }

    const service = container.resolve<LuxeOrderTrackingModuleService>(
      LUXE_ORDER_TRACKING_MODULE,
    );
    if (!compensation.previous) {
      await service.deleteShipments(compensation.id);
      return;
    }

    const { id } = compensation.previous;
    await service.updateShipments({
      id,
      order_id: compensation.previous.order_id,
      status: compensation.previous.status,
      courier: compensation.previous.courier,
      estimated_delivery_at: compensation.previous.estimated_delivery_at,
      events: compensation.previous.events,
    });
  },
);

export const updateOrderShipmentWorkflow = createWorkflow(
  "update-order-shipment",
  function (input: ShipmentMutationInput) {
    const result = updateShipmentStep(input);
    when(result, ({ changed }) => changed).then(() => {
      emitEventStep({
        eventName: "luxe.shipment.updated",
        data: transform({ input, result }, ({ input, result }) => ({
          order_id: input.order_id,
          status: result.shipment.status,
          estimated_delivery_at: result.shipment.estimated_delivery_at,
        })),
      });
    });
    return new WorkflowResponse({
      shipment: transform({ result }, ({ result }) => result.shipment),
    });
  },
);
