import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  getLuxeMediaService,
  type MediaAssetRecord,
} from "../lib/media-assets"
import { processMediaAsset } from "../lib/media-asset-processing"

let isRunning = false
const STALE_PROCESSING_MS = 15 * 60 * 1000

export default async function processLuxeMediaAssets(
  container: MedusaContainer,
): Promise<void> {
  if (isRunning) {
    return
  }

  isRunning = true
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  try {
    const service = getLuxeMediaService(container)
    const queuedAssets = (await service.listMediaAssets({
      status: "queued",
    })) as MediaAssetRecord[]
    const processingAssets = (await service.listMediaAssets({
      status: "processing",
    })) as MediaAssetRecord[]
    const staleAssets = processingAssets.filter((asset) => {
      const updatedAt = new Date(asset.updated_at).getTime()
      return (
        Number.isFinite(updatedAt) &&
        Date.now() - updatedAt > STALE_PROCESSING_MS
      )
    })

    for (const asset of staleAssets) {
      await service.updateMediaAssets([
        {
          id: asset.id,
          status: "queued",
          error: "Recovered after a stale processing lease.",
        },
      ])
    }

    const candidates = [...queuedAssets, ...staleAssets]
    for (const asset of candidates) {
      try {
        await processMediaAsset(asset.id, container)
      } catch (error) {
        logger.error(
          `Luxe media processing failed for asset ${asset.id}: ${
            error instanceof Error ? error.message : "Unknown error"
          }`,
        )
      }
    }
  } finally {
    isRunning = false
  }
}

export const config = {
  name: "luxe-media-processing",
  schedule: "*/30 * * * *",
}
