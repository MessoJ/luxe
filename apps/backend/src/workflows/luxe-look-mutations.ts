import type { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"
import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { LUXE_LOOKS_MODULE } from "../modules/luxe-looks/constants"
import type LuxeLooksModuleService from "../modules/luxe-looks/service"

type LookData =
  Parameters<LuxeLooksModuleService["createLooks"]>[0][number]
type LookRecord = Awaited<
  ReturnType<LuxeLooksModuleService["retrieveLook"]>
>
type LookItemData =
  Parameters<LuxeLooksModuleService["createLookItems"]>[0][number]
type LookItemRecord = Awaited<
  ReturnType<LuxeLooksModuleService["listLookItems"]>
>[number]

function getService(container: MedusaContainer): LuxeLooksModuleService {
  return container.resolve<LuxeLooksModuleService>(LUXE_LOOKS_MODULE)
}

function toLookData(look: LookRecord): LookData {
  return {
    id: look.id,
    look_number: look.look_number,
    title: look.title,
    handle: look.handle,
    description: look.description,
    hero_image_url: look.hero_image_url,
    bundle_price_kes: look.bundle_price_kes,
    compare_at_price_kes: look.compare_at_price_kes,
    status: look.status,
  }
}

function toLookItemData(item: LookItemRecord): LookItemData {
  return {
    id: item.id,
    look_id: item.look_id,
    product_id: item.product_id,
    label: item.label,
    position: item.position,
    quantity: item.quantity,
  }
}

const createLookStep = createStep<
  { look: LookData },
  LookRecord,
  { id: string } | undefined
>(
  "create-look",
  async (
    input: { look: LookData },
    { container }: { container: MedusaContainer },
  ) => {
    const [look] = await getService(container).createLooks([input.look])
    if (!look) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "Look creation did not return a record.",
      )
    }
    return new StepResponse(look, { id: look.id })
  },
  async (
    compensation: { id: string } | undefined,
    { container }: { container: MedusaContainer },
  ) => {
    if (compensation) {
      await getService(container).deleteLooks(compensation.id)
    }
  },
)

const createLookItemsStep = createStep<
  { lookId: string; items: LookItemData[] },
  LookItemRecord[],
  { lookId: string } | undefined
>(
  "create-look-items",
  async (
    input: { lookId: string; items: LookItemData[] },
    { container }: { container: MedusaContainer },
  ) => {
    try {
      const items = await getService(container).createLookItems(
        input.items.map((item) => ({
          ...item,
          look_id: input.lookId,
        })),
      )
      return new StepResponse(items, { lookId: input.lookId })
    } catch (error) {
      return StepResponse.permanentFailure(
        `Could not create look items: ${String(error)}`,
        { lookId: input.lookId },
      )
    }
  },
  async (
    compensation: { lookId: string } | undefined,
    { container }: { container: MedusaContainer },
  ) => {
    if (!compensation) {
      return
    }
    const service = getService(container)
    const items = await service.listLookItems({
      look_id: compensation.lookId,
    })
    if (items.length) {
      await service.deleteLookItems(items.map((item) => item.id))
    }
  },
)

export const createLookWithItemsWorkflow = createWorkflow(
  "create-look-with-items",
  (input: { look: LookData; items: LookItemData[] }) => {
    const look = createLookStep({ look: input.look })
    const items = createLookItemsStep({
      lookId: look.id,
      items: input.items,
    })
    return new WorkflowResponse({ look, items })
  },
)

const updateLookStep = createStep<
  { id: string; updates: Partial<LookData> },
  LookRecord,
  { previous: LookRecord } | undefined
>(
  "update-look",
  async (
    input: { id: string; updates: Partial<LookData> },
    { container }: { container: MedusaContainer },
  ) => {
    const service = getService(container)
    const previous = await service.retrieveLook(input.id)
    if (!Object.keys(input.updates).length) {
      return new StepResponse(previous, { previous })
    }
    try {
      const [look] = await service.updateLooks([
        { selector: { id: input.id }, data: input.updates },
      ])
      if (!look) {
        return StepResponse.permanentFailure(
          "Look update did not return a record.",
          { previous },
        )
      }
      return new StepResponse(look, { previous })
    } catch (error) {
      return StepResponse.permanentFailure(
        `Could not update look: ${String(error)}`,
        { previous },
      )
    }
  },
  async (
    compensation: { previous: LookRecord } | undefined,
    { container }: { container: MedusaContainer },
  ) => {
    if (!compensation) {
      return
    }
    await getService(container).updateLooks([
      {
        selector: { id: compensation.previous.id },
        data: toLookData(compensation.previous),
      },
    ])
  },
)

const replaceLookItemsStep = createStep<
  { lookId: string; items?: LookItemData[] },
  LookItemRecord[],
  {
    lookId: string
    previous: LookItemRecord[]
    changed: boolean
  } | undefined
>(
  "replace-look-items",
  async (
    input: { lookId: string; items?: LookItemData[] },
    { container }: { container: MedusaContainer },
  ) => {
    const service = getService(container)
    const previous = await service.listLookItems({ look_id: input.lookId })
    if (input.items === undefined) {
      return new StepResponse(previous, {
        lookId: input.lookId,
        previous,
        changed: false,
      })
    }
    const compensation = {
      lookId: input.lookId,
      previous,
      changed: true,
    }
    try {
      if (previous.length) {
        await service.deleteLookItems(previous.map((item) => item.id))
      }
      const items = await service.createLookItems(
        input.items.map((item) => ({
          ...item,
          look_id: input.lookId,
        })),
      )
      return new StepResponse(items, compensation)
    } catch (error) {
      return StepResponse.permanentFailure(
        `Could not replace look items: ${String(error)}`,
        compensation,
      )
    }
  },
  async (
    compensation:
      | {
          lookId: string
          previous: LookItemRecord[]
          changed: boolean
        }
      | undefined,
    { container }: { container: MedusaContainer },
  ) => {
    if (!compensation?.changed) {
      return
    }
    const service = getService(container)
    const current = await service.listLookItems({
      look_id: compensation.lookId,
    })
    if (current.length) {
      await service.deleteLookItems(current.map((item) => item.id))
    }
    if (compensation.previous.length) {
      await service.restoreLookItems(
        compensation.previous.map((item) => item.id),
      )
    }
  },
)

export const updateLookWithItemsWorkflow = createWorkflow(
  "update-look-with-items",
  (input: {
    id: string
    updates: Partial<LookData>
    items?: LookItemData[]
  }) => {
    const look = updateLookStep({ id: input.id, updates: input.updates })
    const items = replaceLookItemsStep({
      lookId: input.id,
      items: input.items,
    })
    return new WorkflowResponse({ look, items })
  },
)

const deleteLookItemsStep = createStep<
  { lookId: string },
  LookItemRecord[],
  { lookId: string; items: LookItemRecord[] } | undefined
>(
  "delete-look-items",
  async (
    input: { lookId: string },
    { container }: { container: MedusaContainer },
  ) => {
    const service = getService(container)
    const items = await service.listLookItems({ look_id: input.lookId })
    if (items.length) {
      try {
        await service.deleteLookItems(items.map((item) => item.id))
      } catch (error) {
        return StepResponse.permanentFailure(
          `Could not delete look items: ${String(error)}`,
          { lookId: input.lookId, items },
        )
      }
    }
    return new StepResponse(items, { lookId: input.lookId, items })
  },
  async (
    compensation:
      | { lookId: string; items: LookItemRecord[] }
      | undefined,
    { container }: { container: MedusaContainer },
  ) => {
    if (compensation?.items.length) {
      await getService(container).restoreLookItems(
        compensation.items.map((item) => item.id),
      )
    }
  },
)

const deleteLookRecordStep = createStep<
  { id: string },
  LookRecord,
  { look: LookRecord } | undefined
>(
  "delete-look-record",
  async (
    input: { id: string },
    { container }: { container: MedusaContainer },
  ) => {
    const service = getService(container)
    const look = await service.retrieveLook(input.id)
    try {
      await service.deleteLooks(input.id)
      return new StepResponse(look, { look })
    } catch (error) {
      return StepResponse.permanentFailure(
        `Could not delete look: ${String(error)}`,
        { look },
      )
    }
  },
  async (
    compensation: { look: LookRecord } | undefined,
    { container }: { container: MedusaContainer },
  ) => {
    if (compensation) {
      await getService(container).restoreLooks(compensation.look.id)
    }
  },
)

export const deleteLookWithItemsWorkflow = createWorkflow(
  "delete-look-with-items",
  (input: { id: string }) => {
    deleteLookItemsStep({ lookId: input.id })
    const look = deleteLookRecordStep(input)
    return new WorkflowResponse(look)
  },
)
