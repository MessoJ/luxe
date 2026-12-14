function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export function getStoreMediaMetadataForUrl(
  metadata: unknown,
  imageUrl: string | null
) {
  if (!imageUrl || !isRecord(metadata)) {
    return {}
  }

  const assets = metadata.luxe_media_assets
  if (!isRecord(assets)) {
    return {}
  }

  const asset = assets[imageUrl]
  return isRecord(asset)
    ? { luxe_media_assets: { [imageUrl]: asset } }
    : {}
}
