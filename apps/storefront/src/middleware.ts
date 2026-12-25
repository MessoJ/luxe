import { HttpTypes } from "@medusajs/types"
import { NextRequest, NextResponse } from "next/server"

const BACKEND_URL = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL
const PUBLISHABLE_API_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
const DEFAULT_REGION = (
  process.env.NEXT_PUBLIC_DEFAULT_REGION || "ke"
).toLowerCase()

const REGION_CACHE_TTL_MS = 24 * 60 * 60 * 1000
const REGION_ERROR_COOLDOWN_MS = 60 * 1000

const regionMapCache = {
  regionMap: new Map<string, HttpTypes.StoreRegion>(),
  regionMapUpdated: 0,
  lastErrorAt: 0,
}

async function getRegionMap() {
  const { regionMap, regionMapUpdated, lastErrorAt } = regionMapCache

  if (!BACKEND_URL || !PUBLISHABLE_API_KEY) {
    return regionMap
  }

  const isFresh =
    regionMap.size > 0 && regionMapUpdated > Date.now() - REGION_CACHE_TTL_MS
  const inCooldown = lastErrorAt > Date.now() - REGION_ERROR_COOLDOWN_MS

  if (!isFresh && !inCooldown) {
    try {
      // Shared global cache tag (NOT per-visitor UUID) so Edge isolates share
      // the cached response and stop cold-booting the backend container.
      const response = await fetch(`${BACKEND_URL}/store/regions`, {
        method: "GET",
        headers: {
          "x-publishable-api-key": PUBLISHABLE_API_KEY,
        },
        next: {
          revalidate: 86400,
          tags: ["regions", "storefront"],
        },
        cache: "force-cache",
      })

      const contentType = response.headers.get("content-type") || ""
      if (!response.ok || !contentType.includes("application/json")) {
        regionMapCache.lastErrorAt = Date.now()
        return regionMapCache.regionMap
      }

      const json = await response.json()
      const { regions } = json

      if (!regions?.length) {
        regionMapCache.lastErrorAt = Date.now()
        return regionMapCache.regionMap
      }

      regionMapCache.regionMap.clear()
      regions.forEach((region: HttpTypes.StoreRegion) => {
        region.countries?.forEach((c) => {
          if (c.iso_2) {
            regionMapCache.regionMap.set(c.iso_2.toLowerCase(), region)
          }
        })
      })

      regionMapCache.regionMapUpdated = Date.now()
      regionMapCache.lastErrorAt = 0
    } catch {
      regionMapCache.lastErrorAt = Date.now()
      return regionMapCache.regionMap
    }
  }

  return regionMapCache.regionMap
}

/**
 * Resolves the country code from the URL, fast-pathing DEFAULT_REGION so
 * normal traffic and crawlers never wake up the Medusa backend from Edge.
 */
export async function middleware(request: NextRequest) {
  const { pathname, search, origin } = request.nextUrl

  if (pathname.includes(".")) {
    return NextResponse.next()
  }

  const firstPathSegment = pathname.split("/")[1]?.toLowerCase()
  const isRoot = pathname === "/"
  const isDefaultRegionPath = firstPathSegment === DEFAULT_REGION

  // Fast path: never hit /store/regions for "/" or "/ke/*" (saves cold boots).
  if (isRoot || isDefaultRegionPath) {
    const response = isRoot
      ? NextResponse.rewrite(new URL(`/${DEFAULT_REGION}`, request.url))
      : NextResponse.next()

    if (!request.cookies.has("_medusa_cache_id")) {
      response.cookies.set("_medusa_cache_id", crypto.randomUUID(), {
        maxAge: 60 * 60 * 24,
        sameSite: "lax",
      })
    }
    return response
  }

  // Only consult backend regions if the URL carries an unknown prefix.
  const regionMap = await getRegionMap()
  if (firstPathSegment && regionMap.has(firstPathSegment)) {
    const response = NextResponse.next()
    if (!request.cookies.has("_medusa_cache_id")) {
      response.cookies.set("_medusa_cache_id", crypto.randomUUID(), {
        maxAge: 60 * 60 * 24,
        sameSite: "lax",
      })
    }
    return response
  }

  const redirectUrl = `${origin}/${DEFAULT_REGION}${pathname}${search || ""}`
  return NextResponse.redirect(redirectUrl, 307)
}

export const config = {
  matcher: [
    "/((?!api|ucp|buy|brand|fit-preview|opengraph-image|twitter-image|robots|sitemap|llms|\\.well-known|_next/static|_next/image|favicon\\.ico|icon\\.png|images|assets|.*\\.(?:png|svg|jpg|jpeg|gif|webp|ico|txt|xml|json)$).*)",
  ],
}
