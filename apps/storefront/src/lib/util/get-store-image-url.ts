const LOCAL_BACKEND_HOSTS = new Set(["localhost", "127.0.0.1"])

export const getStoreImageUrl = (imageUrl: string) => {
  const backendUrl = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL

  if (!backendUrl) {
    return imageUrl
  }

  const image = new URL(imageUrl, backendUrl)

  if (
    !image.pathname.startsWith("/static/") ||
    !LOCAL_BACKEND_HOSTS.has(image.hostname)
  ) {
    return imageUrl
  }

  const backend = new URL(backendUrl)
  return new URL(
    `${image.pathname}${image.search}${image.hash}`,
    backend.origin,
  ).toString()
}
