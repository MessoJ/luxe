export interface SecureCookieContext {
  forwardedProto?: string | null
  origin?: string | null
  referer?: string | null
  host?: string | null
  baseUrl?: string | null
  nodeEnv?: string | null
}

export function isLocalOrPrivateHost(rawHost?: string | null): boolean {
  if (!rawHost) return false
  const cleaned = rawHost.trim().toLowerCase()
  const hostNoPort = cleaned.startsWith("[")
    ? cleaned.slice(1, cleaned.indexOf("]") > -1 ? cleaned.indexOf("]") : undefined)
    : cleaned.split(":")[0]

  if (
    hostNoPort === "localhost" ||
    hostNoPort === "127.0.0.1" ||
    hostNoPort === "::1" ||
    hostNoPort.endsWith(".local")
  ) {
    return true
  }

  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(hostNoPort)
  if (!ipv4Match) return false

  const [, aStr, bStr] = ipv4Match
  const a = Number(aStr)
  const b = Number(bStr)

  if (a === 10) return true
  if (a === 192 && b === 168) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  return false
}

/**
 * Resolves whether auth/cart/locale cookies should carry the `Secure` attribute.
 * Production HTTPS requests get `true`, whereas plain HTTP LAN / localhost
 * (`next start` without TLS) gets `false` so phones on LAN IPs store cookies.
 */
export function resolveSecureCookieFlag(ctx: SecureCookieContext): boolean {
  const proto = ctx.forwardedProto?.split(",")[0]?.trim().toLowerCase()
  if (proto === "https") return true
  if (proto === "http") return false

  const origin = ctx.origin?.trim().toLowerCase()
  if (origin?.startsWith("https://")) return true
  if (origin?.startsWith("http://")) return false

  const referer = ctx.referer?.trim().toLowerCase()
  if (referer?.startsWith("https://")) return true
  if (referer?.startsWith("http://")) return false

  const baseUrl = ctx.baseUrl?.trim().toLowerCase() ?? ""
  if (isLocalOrPrivateHost(ctx.host) && (!baseUrl || baseUrl.startsWith("http://"))) {
    return false
  }

  return ctx.nodeEnv === "production" && !baseUrl.startsWith("http://")
}

export interface CheckoutCallbackOriginContext {
  origin?: string | null
  forwardedProto?: string | null
  forwardedHost?: string | null
  host?: string | null
  fallbackOrigin?: string | null
}

/**
 * Resolves the active storefront origin for Paystack return callbacks.
 * Allows HTTPS everywhere and plain HTTP on localhost or private LAN IPs,
 * while rejecting plain HTTP on public hostnames.
 */
export function resolveCheckoutCallbackOrigin(
  ctx: CheckoutCallbackOriginContext,
): { origin: string } | { error: string } {
  let candidate: string | undefined

  const origin = ctx.origin?.trim()
  if (
    origin &&
    /^https?:\/\//i.test(origin) &&
    URL.canParse(origin)
  ) {
    candidate = new URL(origin).origin
  }

  if (!candidate) {
    const rawHost =
      (ctx.forwardedHost ?? ctx.host)?.split(",")[0]?.trim()
    if (rawHost) {
      const forwardedProto = ctx.forwardedProto
        ?.split(",")[0]
        ?.trim()
        .toLowerCase()
      const proto =
        forwardedProto === "http" || forwardedProto === "https"
          ? forwardedProto
          : isLocalOrPrivateHost(rawHost)
            ? "http"
            : "https"
      const built = `${proto}://${rawHost}`
      if (URL.canParse(built)) {
        candidate = new URL(built).origin
      }
    }
  }

  if (!candidate && ctx.fallbackOrigin && URL.canParse(ctx.fallbackOrigin)) {
    candidate = new URL(ctx.fallbackOrigin).origin
  }

  if (!candidate) {
    return {
      error: "Secure checkout is unavailable for this storefront URL.",
    }
  }

  const parsed = new URL(candidate)
  const allowed =
    parsed.protocol === "https:" ||
    (parsed.protocol === "http:" && isLocalOrPrivateHost(parsed.hostname))

  if (!allowed) {
    return {
      error: "Secure checkout is unavailable for this storefront URL.",
    }
  }

  return { origin: parsed.origin }
}
