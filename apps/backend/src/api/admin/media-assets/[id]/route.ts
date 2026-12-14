import { MedusaError } from "@medusajs/framework/utils"
import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  getLuxeMediaService,
  mediaAssetParamsSchema,
} from "../../../../lib/media-assets"

function getAssetId(req: MedusaRequest): string {
  const parsed = mediaAssetParamsSchema.safeParse(req.params)
  if (!parsed.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, parsed.error.message)
  }
  return parsed.data.id
}

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const service = getLuxeMediaService(req.scope)
  const asset = await service.retrieveMediaAsset(getAssetId(req))
  res.json({ asset })
}

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const service = getLuxeMediaService(req.scope)
  const asset = await service.retrieveMediaAsset(getAssetId(req))

  if (asset.status === "processing") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Media processing is already in progress.",
    )
  }

  const [queued] = await service.updateMediaAssets([
    {
      id: asset.id,
      status: "queued",
      error: null,
    },
  ])
  res.status(202).json({ asset: queued })
}
