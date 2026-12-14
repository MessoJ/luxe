import type { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { createRemoteLinkStep } from "@medusajs/medusa/core-flows"
import { LUXE_LOOKS_MODULE } from "../modules/luxe-looks/constants"
import type LuxeLooksModuleService from "../modules/luxe-looks/service"
import { LUXE_MEDIA_METADATA_KEY } from "../modules/luxe-media/constants"
import {
  getLuxeMediaService,
  mediaAssetMetadata,
  type MediaAssetRecord,
} from "../lib/media-assets"
import { lookHotspotsSchema } from "../modules/luxe-looks/validation"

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
type ReplaceLookItemsResult = {
  items: LookItemRecord[]
  previous: LookItemRecord[]
}
type LookHotspots = ReturnType<typeof lookHotspotsSchema.parse>

function getService(container: MedusaContainer): LuxeLooksModuleService {
  return container.resolve<LuxeLooksModuleService>(LUXE_LOOKS_MODULE)
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

async function addLookMediaMetadata(
  metadata: Record<string, unknown> | null | undefined,
  imageUrl: string | null | undefined,
  container: MedusaContainer,
): Promise<Record<string, unknown> | null> {
  if (!imageUrl) {
    return metadata ?? null
  }

  const mediaService = getLuxeMediaService(container)
  const assets = (await mediaService.listMediaAssets({
    original_url: imageUrl,
  })) as MediaAssetRecord[]
  const asset = assets[0]
  if (!asset) {
    return metadata ?? null
  }

  const currentMetadata = metadata ?? {}
  const currentAssets = asRecord(currentMetadata[LUXE_MEDIA_METADATA_KEY])
  return {
    ...currentMetadata,
    [LUXE_MEDIA_METADATA_KEY]: {
      ...currentAssets,
      [imageUrl]: mediaAssetMetadata(asset),
    },
  }
}

function toLookData(look: LookRecord): LookData {
  return {
    id: look.id,
    look_number: look.look_number,
    title: look.title,
    handle: look.handle,
    subtitle: look.subtitle,
    sort_order: look.sort_order,
    description: look.description,
    hero_image_url: look.hero_image_url,
    cutout_image_url: look.cutout_image_url,
    hotspots: look.hotspots,
    metadata: look.metadata,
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
    const placeholderMetadata = {
      ...(input.look.metadata ?? {}),
      is_placeholder:
        !input.look.hero_image_url ||
        input.look.metadata?.is_placeholder === true,
    }
    const metadata = await addLookMediaMetadata(
      placeholderMetadata,
      input.look.hero_image_url,
      container,
    )
    const [look] = await getService(container).createLooks([
      {
        ...input.look,
        metadata,
      },
    ])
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
    const productLinks = transform({ items }, ({ items }) =>
      items.map((item) => ({
        [Modules.PRODUCT]: { product_id: item.product_id },
        [LUXE_LOOKS_MODULE]: { luxe_look_item_id: item.id },
      })),
    )
    createRemoteLinkStep(productLinks)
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
    const updates = { ...input.updates }
    if (Object.prototype.hasOwnProperty.call(input.updates, "hotspots")) {
      const hotspots = lookHotspotsSchema.parse(input.updates.hotspots)
      const items = await service.listLookItems({ look_id: previous.id })
      const itemIds = new Set(items.map((item) => item.id))
      const invalidItem = hotspots.points.find(
        (point) => !itemIds.has(point.look_item_id),
      )

      if (invalidItem) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          "Each hotspot must reference a piece in this look.",
        )
      }
    }

    if (Object.prototype.hasOwnProperty.call(input.updates, "hero_image_url")) {
      const metadata = {
        ...(previous.metadata ?? {}),
        ...(input.updates.metadata ?? {}),
      }
      updates.metadata = await addLookMediaMetadata(
        {
          ...metadata,
          is_placeholder:
            !input.updates.hero_image_url ||
            metadata.is_placeholder === true,
        },
        input.updates.hero_image_url,
        container,
      )
    }
    if (!Object.keys(updates).length) {
      return new StepResponse(previous, { previous })
    }
    try {
      const [look] = await service.updateLooks([
        { selector: { id: input.id }, data: updates },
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
  ReplaceLookItemsResult,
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
      return new StepResponse(
        { items: previous, previous },
        { lookId: input.lookId, previous, changed: false },
      )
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
      return new StepResponse({ items, previous }, compensation)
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

const remapLookHotspotsStep = createStep<
  {
    look: LookRecord
    items: ReplaceLookItemsResult
    remap: boolean
  },
  LookRecord,
  { id: string; hotspots: LookHotspots } | undefined
>(
  "remap-look-hotspots",
  async (
    input: {
      look: LookRecord
      items: ReplaceLookItemsResult
      remap: boolean
    },
    { container }: { container: MedusaContainer },
  ) => {
    if (!input.remap) {
      return new StepResponse(input.look)
    }

    const previousHotspots = lookHotspotsSchema.parse(input.look.hotspots)
    const points = previousHotspots.points.flatMap((point) => {
      const previous = input.items.previous.find(
        (item) => item.id === point.look_item_id,
      )
      const current = input.items.items.find(
        (item) => item.position === previous?.position,
      )

      return current ? [{ ...point, look_item_id: current.id }] : []
    })
    const hotspots = { points }
    const [look] = await getService(container).updateLooks([
      {
        selector: { id: input.look.id },
        data: { hotspots },
      },
    ])
    if (!look) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "Look hotspot remapping did not return a record.",
      )
    }

    return new StepResponse(look, {
      id: look.id,
      hotspots: previousHotspots,
    })
  },
  async (
    compensation:
      | { id: string; hotspots: LookHotspots }
      | undefined,
    { container }: { container: MedusaContainer },
  ) => {
    if (compensation) {
      await getService(container).updateLooks([
        {
          selector: { id: compensation.id },
          data: { hotspots: compensation.hotspots },
        },
      ])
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
    const shouldRemap = transform(input, ({ items }) => items !== undefined)
    const lookWithCurrentHotspots = remapLookHotspotsStep({
      look,
      items,
      remap: shouldRemap,
    })
    when(input, ({ items }) => items !== undefined).then(() => {
      const productLinks = transform({ items }, ({ items }) =>
        items.items.map((item) => ({
          [Modules.PRODUCT]: { product_id: item.product_id },
          [LUXE_LOOKS_MODULE]: { luxe_look_item_id: item.id },
        })),
      )
      createRemoteLinkStep(productLinks)
    })
    return new WorkflowResponse({
      look: lookWithCurrentHotspots,
      items: transform({ items }, ({ items }) => items.items),
    })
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
