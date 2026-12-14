export const MEDIA_USE_CONFIG = {
  productTile: {
    widths: [384, 768],
    sizes:
      "(max-width: 767px) calc((100vw - 44px) / 2), (max-width: 1023px) calc((100vw - 96px) / 3), (max-width: 1279px) calc((100vw - 128px) / 3), 384px",
  },
  pdpGallery: {
    widths: [800, 1408],
    sizes: "(max-width: 767px) 100vw, (max-width: 1280px) 57.5vw, 690px",
  },
  searchRow: {
    widths: [144],
    sizes: "72px",
  },
  cartThumbnail: {
    widths: [128, 192],
    sizes: "(max-width: 767px) 76px, 96px",
  },
  adminPreview: {
    widths: [512],
    sizes: "256px",
  },
  socialShare: {
    widths: [1200],
    sizes: "1200px",
    height: 630,
  },
} as const

export type MediaUse = keyof typeof MEDIA_USE_CONFIG
export type MediaFormat = "webp" | "avif"

export type StoredMediaVariant = {
  url: string
  width: number
  height: number
  format: MediaFormat
  sizeBytes: number
}

export type StoredMediaUse = {
  sizes: string
  variants: Record<
    string,
    {
      webp: StoredMediaVariant
      avif: StoredMediaVariant
    }
  >
}

export type StoredMediaAsset = {
  originalUrl: string
  status: "queued" | "processing" | "ready" | "failed"
  originalWidth?: number
  originalHeight?: number
  blurDataURL?: string
  uses: Partial<Record<MediaUse, StoredMediaUse>>
}
