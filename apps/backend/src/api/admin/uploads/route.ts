import {
  type MedusaRequest,
  type MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { uploadFilesWorkflow } from "@medusajs/medusa/core-flows"
import {
  getLuxeMediaService,
  registerMediaAsset,
  uploadedFilesResponseSchema,
} from "../../../lib/media-assets"

type UploadedInputFile = {
  buffer: Buffer
  originalname: string
  mimetype: string
}

type AdminUploadRequest = MedusaRequest & {
  files?: UploadedInputFile[]
}

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const files = (req as AdminUploadRequest).files
  if (!files?.length) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "No files were uploaded.",
    )
  }

  const { result } = await uploadFilesWorkflow(req.scope).run({
    input: {
      files: files.map((file) => ({
        filename: file.originalname,
        mimeType: file.mimetype,
        content: file.buffer.toString("base64"),
        access: "public",
      })),
    },
  })

  const parsed = uploadedFilesResponseSchema.safeParse({ files: result })
  if (!parsed.success || parsed.data.files.length !== files.length) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Uploaded files were stored, but their media processing status could not be recorded.",
    )
  }

  const service = getLuxeMediaService(req.scope)
  for (const [index, uploaded] of parsed.data.files.entries()) {
    const input = files[index]
    if (input.mimetype.startsWith("image/")) {
      await registerMediaAsset(service, {
        originalUrl: uploaded.url,
        filename: input.originalname,
        mimeType: input.mimetype,
      })
    }
  }

  res.status(200).json({ files: result })
}
