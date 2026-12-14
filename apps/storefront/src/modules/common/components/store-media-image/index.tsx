"use client"

import Image, { type ImageLoaderProps } from "next/image"
import { getStoreImageUrl } from "@lib/util/get-store-image-url"

type MediaUse =
  | "productTile"
  | "pdpGallery"
  | "searchRow"
  | "cartThumbnail"
  | "adminPreview"
  | "socialShare"

type Variant = {
  url: string
  width: number
  height: number
}

type StoreMediaSource = {
  sizes: string
  width: number
  height: number
  blurDataURL?: string
  variants: Variant[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isVariant(value: unknown): value is Variant {
  return (
    isRecord(value) &&
    typeof value.url === "string" &&
    typeof value.width === "number" &&
    typeof value.height === "number"
  )
}

function getStoreMediaSource(
  metadata: unknown,
  originalUrl: string,
  use: MediaUse,
): StoreMediaSource | null {
  if (!isRecord(metadata) || !isRecord(metadata.luxe_media_assets)) {
    return null
  }

  const asset = metadata.luxe_media_assets[originalUrl]
  if (!isRecord(asset) || asset.status !== "ready" || !isRecord(asset.uses)) {
    return null
  }

  const mediaUse = asset.uses[use]
  if (
    !isRecord(mediaUse) ||
    typeof mediaUse.sizes !== "string" ||
    !isRecord(mediaUse.variants)
  ) {
    return null
  }

  const variants = Object.values(mediaUse.variants)
    .map((entry) => (isRecord(entry) ? entry.webp : undefined))
    .filter(isVariant)
    .sort((left, right) => left.width - right.width)

  const largest = variants.at(-1)
  if (!largest || !variants.length) {
    return null
  }

  return {
    sizes: mediaUse.sizes,
    width: largest.width,
    height: largest.height,
    blurDataURL:
      typeof asset.blurDataURL === "string" ? asset.blurDataURL : undefined,
    variants,
  }
}

const fallbackSizesByUse: Record<MediaUse, string> = {
  productTile: "(max-width: 767px) 50vw, 25vw",
  pdpGallery: "(max-width: 767px) 100vw, 75vw",
  searchRow: "72px",
  cartThumbnail: "96px",
  adminPreview: "256px",
  socialShare: "1200px",
}

export default function StoreMediaImage({
  metadata,
  originalUrl,
  use,
  alt,
  className,
  priority = false,
  loading,
}: {
  metadata: unknown
  originalUrl?: string | null
  use: MediaUse
  alt: string
  className?: string
  priority?: boolean
  loading?: "eager" | "lazy"
}) {
  if (!originalUrl) {
    return null
  }

  const source = getStoreMediaSource(metadata, originalUrl, use)
  if (!source) {
    return (
      <Image
        alt={alt}
        className={className}
        fetchPriority={priority ? "high" : undefined}
        fill
        loading={loading}
        preload={priority}
        sizes={fallbackSizesByUse[use]}
        src={getStoreImageUrl(originalUrl)}
      />
    )
  }

  const loader = ({ width }: ImageLoaderProps) => {
    const variant =
      source.variants.find((variant) => variant.width >= width) ??
      source.variants[source.variants.length - 1]

    return getStoreImageUrl(variant.url)
  }

  return (
    <Image
      alt={alt}
      className={className}
      fetchPriority={priority ? "high" : undefined}
      height={source.height}
      loader={loader}
      loading={priority ? undefined : loading}
      placeholder={source.blurDataURL ? "blur" : "empty"}
      blurDataURL={source.blurDataURL}
      preload={priority}
      sizes={source.sizes}
      src={getStoreImageUrl(source.variants[0].url)}
      width={source.width}
    />
  )
}
