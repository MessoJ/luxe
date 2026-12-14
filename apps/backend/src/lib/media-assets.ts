import { z } from "@medusajs/framework/zod"
import { MedusaError } from "@medusajs/framework/utils"
import { LUXE_MEDIA_MODULE } from "../modules/luxe-media/constants"
import type LuxeMediaModuleService from "../modules/luxe-media/service"

export const uploadedFilesResponseSchema = z.object({
  files: z.array(
    z.object({
      url: z.string().url(),
      filename: z.string().optional(),
      mimeType: z.string().optional(),
      mime_type: z.string().optional(),
    }).passthrough(),
  ),
}).passthrough()

export const mediaAssetParamsSchema = z.object({
  id: z.string().min(1),
})

export const mediaAssetStatusSchema = z.enum([
  "queued",
  "processing",
  "ready",
  "failed",
])

export type MediaAssetStatus = z.infer<typeof mediaAssetStatusSchema>

export type MediaAssetRecord = {
  id: string
  original_url: string
  filename: string
  mime_type: string
  status: MediaAssetStatus
  original_width: number | null
  original_height: number | null
  sha256: string | null
  variants_json: string
  blur_data_url: string | null
  error: string | null
  attempts: number
  created_at: Date | string
  updated_at: Date | string
}

function parseVariants(value: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(value)
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      !Array.isArray(parsed)
    ) {
      return parsed as Record<string, unknown>
    }
  } catch {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Stored media variant metadata is not valid JSON.",
    )
  }

  return {}
}

export function mediaAssetMetadata(
  asset: MediaAssetRecord,
): Record<string, unknown> {
  return {
    originalUrl: asset.original_url,
    status: asset.status,
    originalWidth: asset.original_width ?? undefined,
    originalHeight: asset.original_height ?? undefined,
    blurDataURL: asset.blur_data_url ?? undefined,
    uses: parseVariants(asset.variants_json),
  }
}

export function getLuxeMediaService(container: {
  resolve<T>(key: string): T
}): LuxeMediaModuleService {
  return container.resolve<LuxeMediaModuleService>(LUXE_MEDIA_MODULE)
}

export async function registerMediaAsset(
  service: LuxeMediaModuleService,
  input: {
    originalUrl: string
    filename: string
    mimeType: string
    width?: number
    height?: number
  },
): Promise<MediaAssetRecord> {
  const existing = await service.listMediaAssets({
    original_url: input.originalUrl,
  })

  if (existing[0]) {
    if (existing[0].status === "processing") {
      return existing[0] as MediaAssetRecord
    }

    const [updated] = await service.updateMediaAssets([
      {
        id: existing[0].id,
        filename: input.filename,
        mime_type: input.mimeType,
        status: "queued",
        original_width: input.width ?? null,
        original_height: input.height ?? null,
        sha256: null,
        variants_json: "{}",
        blur_data_url: null,
        error: null,
      },
    ])
    return updated as MediaAssetRecord
  }

  const [created] = await service.createMediaAssets([
    {
      original_url: input.originalUrl,
      filename: input.filename,
      mime_type: input.mimeType,
      status: "queued",
      original_width: input.width ?? null,
      original_height: input.height ?? null,
      sha256: null,
      variants_json: "{}",
      blur_data_url: null,
      error: null,
      attempts: 0,
    },
  ])
  return created as MediaAssetRecord
}
