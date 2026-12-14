import type { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"
import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  LUXE_CONTENT_BLOCKS_MODULE,
  type ContentBlockSlot,
  type ContentBlockStatus,
} from "../modules/luxe-content-blocks/constants"
import type LuxeContentBlocksService from "../modules/luxe-content-blocks/service"

export type ContentBlockInput = {
  slot: ContentBlockSlot
  title: string
  body: string
  cta_label?: string | null
  link_target?: string | null
  position?: number
  status?: ContentBlockStatus
  starts_at?: Date | null
  ends_at?: Date | null
  image_url?: string | null
  metadata?: Record<string, unknown> | null
}

export type SaleScheduleInput = {
  name: string
  target_type: "product" | "collection" | "promo_code"
  target_id: string
  discount_percent?: number | null
  compare_at_active?: boolean
  status?: "draft" | "active" | "paused" | "ended"
  starts_at?: Date | null
  ends_at?: Date | null
  metadata?: Record<string, unknown> | null
}

type ContentBlockRecord = Awaited<
  ReturnType<LuxeContentBlocksService["retrieveContentBlock"]>
>
type SaleScheduleRecord = Awaited<
  ReturnType<LuxeContentBlocksService["retrieveSaleSchedule"]>
>

export async function revalidateStorefrontContentBlocks(
  tags: string[] = ["content-blocks", "storefront"],
): Promise<void> {
  const storefrontUrl = process.env.STOREFRONT_URL?.replace(/\/+$/, "")
  if (!storefrontUrl) {
    return
  }

  try {
    await fetch(`${storefrontUrl}/api/revalidate`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(process.env.REVALIDATE_SECRET
          ? { "x-revalidate-secret": process.env.REVALIDATE_SECRET }
          : {}),
      },
      body: JSON.stringify({ tags }),
    })
  } catch {
    // Storefront cache revalidation is best-effort when storefront is offline.
  }
}

const createContentBlockStep = createStep<
  ContentBlockInput,
  ContentBlockRecord,
  string
>(
  "create-luxe-content-block",
  async (input, { container }: { container: MedusaContainer }) => {
    const service = container.resolve<LuxeContentBlocksService>(
      LUXE_CONTENT_BLOCKS_MODULE,
    )
    const created = await service.createContentBlocks({
      slot: input.slot,
      title: input.title,
      body: input.body,
      cta_label: input.cta_label ?? null,
      link_target: input.link_target ?? null,
      position: input.position ?? 0,
      status: input.status ?? "draft",
      starts_at: input.starts_at ?? null,
      ends_at: input.ends_at ?? null,
      image_url: input.image_url ?? null,
      metadata: input.metadata ?? null,
    })
    await revalidateStorefrontContentBlocks()
    return new StepResponse(created, created.id)
  },
  async (createdId, { container }: { container: MedusaContainer }) => {
    if (!createdId) return
    const service = container.resolve<LuxeContentBlocksService>(
      LUXE_CONTENT_BLOCKS_MODULE,
    )
    await service.deleteContentBlocks(createdId)
    await revalidateStorefrontContentBlocks()
  },
)

const updateContentBlockStep = createStep<
  { id: string; patch: Partial<ContentBlockInput> },
  ContentBlockRecord,
  ContentBlockRecord
>(
  "update-luxe-content-block",
  async ({ id, patch }, { container }: { container: MedusaContainer }) => {
    const service = container.resolve<LuxeContentBlocksService>(
      LUXE_CONTENT_BLOCKS_MODULE,
    )
    const previous = await service.retrieveContentBlock(id)
    const updated = await service.updateContentBlocks({
      id,
      ...patch,
    })
    await revalidateStorefrontContentBlocks()
    return new StepResponse(updated, previous)
  },
  async (previous, { container }: { container: MedusaContainer }) => {
    if (!previous) return
    const service = container.resolve<LuxeContentBlocksService>(
      LUXE_CONTENT_BLOCKS_MODULE,
    )
    await service.updateContentBlocks({
      id: previous.id,
      slot: previous.slot,
      title: previous.title,
      body: previous.body,
      cta_label: previous.cta_label,
      link_target: previous.link_target,
      position: previous.position,
      status: previous.status,
      starts_at: previous.starts_at,
      ends_at: previous.ends_at,
      image_url: previous.image_url,
      metadata: previous.metadata,
    })
    await revalidateStorefrontContentBlocks()
  },
)

const reorderContentBlocksStep = createStep<
  { ordered_ids: string[] },
  ContentBlockRecord[],
  { id: string; position: number }[]
>(
  "reorder-luxe-content-blocks",
  async ({ ordered_ids }, { container }: { container: MedusaContainer }) => {
    const service = container.resolve<LuxeContentBlocksService>(
      LUXE_CONTENT_BLOCKS_MODULE,
    )
    const existing = await service.listContentBlocks({})
    const existingById = new Map(existing.map((block) => [block.id, block]))
    const previousPositions: { id: string; position: number }[] = []
    const updates: { id: string; position: number }[] = []

    ordered_ids.forEach((id, index) => {
      const current = existingById.get(id)
      if (!current) {
        throw new MedusaError(
          MedusaError.Types.NOT_FOUND,
          `Content block "${id}" was not found.`,
        )
      }
      previousPositions.push({ id, position: current.position })
      updates.push({ id, position: index })
    })

    const updated = updates.length
      ? await service.updateContentBlocks(updates)
      : []
    await revalidateStorefrontContentBlocks()
    return new StepResponse(updated, previousPositions)
  },
  async (previousPositions, { container }: { container: MedusaContainer }) => {
    if (!previousPositions?.length) return
    const service = container.resolve<LuxeContentBlocksService>(
      LUXE_CONTENT_BLOCKS_MODULE,
    )
    await service.updateContentBlocks(previousPositions)
    await revalidateStorefrontContentBlocks()
  },
)

const deleteContentBlockStep = createStep<
  { id: string },
  { deleted_id: string },
  ContentBlockRecord
>(
  "delete-luxe-content-block",
  async ({ id }, { container }: { container: MedusaContainer }) => {
    const service = container.resolve<LuxeContentBlocksService>(
      LUXE_CONTENT_BLOCKS_MODULE,
    )
    const previous = await service.retrieveContentBlock(id)
    await service.deleteContentBlocks(id)
    await revalidateStorefrontContentBlocks()
    return new StepResponse({ deleted_id: id }, previous)
  },
  async (previous, { container }: { container: MedusaContainer }) => {
    if (!previous) return
    const service = container.resolve<LuxeContentBlocksService>(
      LUXE_CONTENT_BLOCKS_MODULE,
    )
    await service.createContentBlocks({
      slot: previous.slot,
      title: previous.title,
      body: previous.body,
      cta_label: previous.cta_label,
      link_target: previous.link_target,
      position: previous.position,
      status: previous.status,
      starts_at: previous.starts_at,
      ends_at: previous.ends_at,
      image_url: previous.image_url,
      metadata: previous.metadata,
    })
    await revalidateStorefrontContentBlocks()
  },
)

const createSaleScheduleStep = createStep<
  SaleScheduleInput,
  SaleScheduleRecord,
  string
>(
  "create-luxe-sale-schedule",
  async (input, { container }: { container: MedusaContainer }) => {
    const service = container.resolve<LuxeContentBlocksService>(
      LUXE_CONTENT_BLOCKS_MODULE,
    )
    const created = await service.createSaleSchedules({
      name: input.name,
      target_type: input.target_type,
      target_id: input.target_id,
      discount_percent: input.discount_percent ?? null,
      compare_at_active: input.compare_at_active ?? true,
      status: input.status ?? "draft",
      starts_at: input.starts_at ?? null,
      ends_at: input.ends_at ?? null,
      metadata: input.metadata ?? null,
    })
    return new StepResponse(created, created.id)
  },
  async (createdId, { container }: { container: MedusaContainer }) => {
    if (!createdId) return
    const service = container.resolve<LuxeContentBlocksService>(
      LUXE_CONTENT_BLOCKS_MODULE,
    )
    await service.deleteSaleSchedules(createdId)
  },
)

const updateSaleScheduleStep = createStep<
  { id: string; patch: Partial<SaleScheduleInput> },
  SaleScheduleRecord,
  SaleScheduleRecord
>(
  "update-luxe-sale-schedule",
  async ({ id, patch }, { container }: { container: MedusaContainer }) => {
    const service = container.resolve<LuxeContentBlocksService>(
      LUXE_CONTENT_BLOCKS_MODULE,
    )
    const previous = await service.retrieveSaleSchedule(id)
    const updated = await service.updateSaleSchedules({
      id,
      ...patch,
    })
    return new StepResponse(updated, previous)
  },
  async (previous, { container }: { container: MedusaContainer }) => {
    if (!previous) return
    const service = container.resolve<LuxeContentBlocksService>(
      LUXE_CONTENT_BLOCKS_MODULE,
    )
    await service.updateSaleSchedules({
      id: previous.id,
      name: previous.name,
      target_type: previous.target_type,
      target_id: previous.target_id,
      discount_percent: previous.discount_percent,
      compare_at_active: previous.compare_at_active,
      status: previous.status,
      starts_at: previous.starts_at,
      ends_at: previous.ends_at,
      metadata: previous.metadata,
    })
  },
)

const deleteSaleScheduleStep = createStep<
  { id: string },
  { deleted_id: string },
  SaleScheduleRecord
>(
  "delete-luxe-sale-schedule",
  async ({ id }, { container }: { container: MedusaContainer }) => {
    const service = container.resolve<LuxeContentBlocksService>(
      LUXE_CONTENT_BLOCKS_MODULE,
    )
    const previous = await service.retrieveSaleSchedule(id)
    await service.deleteSaleSchedules(id)
    return new StepResponse({ deleted_id: id }, previous)
  },
  async (previous, { container }: { container: MedusaContainer }) => {
    if (!previous) return
    const service = container.resolve<LuxeContentBlocksService>(
      LUXE_CONTENT_BLOCKS_MODULE,
    )
    await service.createSaleSchedules({
      name: previous.name,
      target_type: previous.target_type,
      target_id: previous.target_id,
      discount_percent: previous.discount_percent,
      compare_at_active: previous.compare_at_active,
      status: previous.status,
      starts_at: previous.starts_at,
      ends_at: previous.ends_at,
      metadata: previous.metadata,
    })
  },
)

export const createContentBlockWorkflow = createWorkflow(
  "create-luxe-content-block",
  function (input: ContentBlockInput) {
    const block = createContentBlockStep(input)
    return new WorkflowResponse({ block })
  },
)

export const updateContentBlockWorkflow = createWorkflow(
  "update-luxe-content-block",
  function (input: { id: string; patch: Partial<ContentBlockInput> }) {
    const block = updateContentBlockStep(input)
    return new WorkflowResponse({ block })
  },
)

export const reorderContentBlocksWorkflow = createWorkflow(
  "reorder-luxe-content-blocks",
  function (input: { ordered_ids: string[] }) {
    const blocks = reorderContentBlocksStep(input)
    return new WorkflowResponse({ blocks })
  },
)

export const deleteContentBlockWorkflow = createWorkflow(
  "delete-luxe-content-block",
  function (input: { id: string }) {
    const deleted = deleteContentBlockStep(input)
    return new WorkflowResponse(deleted)
  },
)

export const createSaleScheduleWorkflow = createWorkflow(
  "create-luxe-sale-schedule",
  function (input: SaleScheduleInput) {
    const schedule = createSaleScheduleStep(input)
    return new WorkflowResponse({ schedule })
  },
)

export const updateSaleScheduleWorkflow = createWorkflow(
  "update-luxe-sale-schedule",
  function (input: { id: string; patch: Partial<SaleScheduleInput> }) {
    const schedule = updateSaleScheduleStep(input)
    return new WorkflowResponse({ schedule })
  },
)

export const deleteSaleScheduleWorkflow = createWorkflow(
  "delete-luxe-sale-schedule",
  function (input: { id: string }) {
    const deleted = deleteSaleScheduleStep(input)
    return new WorkflowResponse(deleted)
  },
)
