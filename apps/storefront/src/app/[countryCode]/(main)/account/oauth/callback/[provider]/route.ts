import { sdk } from "@lib/config"
import { getCacheTag, setAuthToken } from "@lib/data/cookies"
import { transferCart } from "@lib/data/customer"
import { revalidateTag } from "next/cache"
import { NextRequest, NextResponse } from "next/server"

function decodeJwtPayload(token: string): Record<string, unknown> {
  try {
    const parts = token.split(".")
    if (parts.length < 2) return {}
    const decoded = Buffer.from(parts[1], "base64url").toString("utf8")
    return JSON.parse(decoded) as Record<string, unknown>
  } catch {
    return {}
  }
}

async function handleOAuthCallback(
  request: NextRequest,
  paramsPromise: Promise<{ countryCode: string; provider: string }>,
  bodyParams?: Record<string, string>
) {
  const { countryCode, provider } = await paramsPromise
  const origin =
    process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/+$/, "") ||
    request.nextUrl.origin

  if (provider !== "google" && provider !== "apple") {
    return NextResponse.redirect(
      new URL(`/${countryCode}/account?oauth_error=unsupported_provider`, origin)
    )
  }

  const queryParams: Record<string, string> = { ...(bodyParams ?? {}) }
  request.nextUrl.searchParams.forEach((value, key) => {
    queryParams[key] = value
  })

  if (queryParams.error) {
    return NextResponse.redirect(
      new URL(`/${countryCode}/account?oauth_error=cancelled`, origin)
    )
  }

  try {
    const callbackResult = await sdk.auth.callback(
      "customer",
      provider,
      queryParams
    )

    let token = typeof callbackResult === "string" ? callbackResult : ""
    if (!token) {
      return NextResponse.redirect(
        new URL(`/${countryCode}/account?oauth_error=auth_failed`, origin)
      )
    }

    const payload = decodeJwtPayload(token)
    if (!payload.actor_id) {
      const metadata =
        (payload.user_metadata as Record<string, unknown> | undefined) ?? {}
      const email =
        typeof metadata.email === "string" ? metadata.email : undefined
      const firstName =
        typeof metadata.given_name === "string"
          ? metadata.given_name
          : typeof metadata.first_name === "string"
            ? metadata.first_name
            : typeof metadata.name === "string"
              ? metadata.name.split(" ")[0]
              : undefined
      const lastName =
        typeof metadata.family_name === "string"
          ? metadata.family_name
          : typeof metadata.last_name === "string"
            ? metadata.last_name
            : typeof metadata.name === "string" && metadata.name.includes(" ")
              ? metadata.name.split(" ").slice(1).join(" ")
              : undefined

      if (email) {
        await sdk.store.customer.create(
          {
            email,
            first_name: firstName,
            last_name: lastName,
          },
          {},
          { authorization: `Bearer ${token}` }
        )

        const refreshed = await sdk.auth.refresh({
          authorization: `Bearer ${token}`,
        })
        if (typeof refreshed === "string" && refreshed) {
          token = refreshed
        }
      }
    }

    await setAuthToken(token)
    const customerCacheTag = await getCacheTag("customers")
    revalidateTag(customerCacheTag, { expire: 0 })
    await transferCart().catch(() => {})

    return NextResponse.redirect(new URL(`/${countryCode}/account`, origin))
  } catch {
    return NextResponse.redirect(
      new URL(`/${countryCode}/account?oauth_error=auth_failed`, origin)
    )
  }
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ countryCode: string; provider: string }> }
) {
  return handleOAuthCallback(request, context.params)
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ countryCode: string; provider: string }> }
) {
  const form = await request.formData().catch(() => null)
  const bodyParams: Record<string, string> = {}
  if (form) {
    form.forEach((value, key) => {
      if (typeof value === "string") {
        bodyParams[key] = value
      }
    })
  }
  return handleOAuthCallback(request, context.params, bodyParams)
}
