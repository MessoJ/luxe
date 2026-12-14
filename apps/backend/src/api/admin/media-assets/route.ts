import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  getLuxeMediaService,
  mediaAssetStatusSchema,
} from "../../../lib/media-assets"

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const parsedStatus = mediaAssetStatusSchema.safeParse(req.query.status)
  if (req.query.status !== undefined && !parsedStatus.success) {
    res.status(400).json({ message: "Invalid media processing status." })
    return
  }

  const service = getLuxeMediaService(req.scope)
  const assets = await service.listMediaAssets(
    parsedStatus.success ? { status: parsedStatus.data } : {},
  )
  res.json({ assets })
}
