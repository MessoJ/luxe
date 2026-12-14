import { randomUUID } from "node:crypto"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import {
  DEFAULT_CONSENT_POLICY_VERSION,
  LUXE_CONSENT_MODULE,
} from "../../../modules/luxe-consent/constants"
import type LuxeConsentService from "../../../modules/luxe-consent/service"
import { recordConsentWorkflow } from "../../../workflows/luxe-consent"

const ConsentBodySchema = z.object({
  consent_id: z.string().min(6).max(120).optional(),
  analytics: z.boolean(),
  advertising: z.boolean(),
  policy_version: z.string().min(1).max(80).optional(),
  source: z.enum(["banner", "preferences", "checkout"]).optional(),
})

export const CONSENT_COOKIE_NAME = "_luxe_consent"

function parseCookieHeader(header: string | undefined): Record<string, string> {
  if (!header) return {}
  return header.split(";").reduce<Record<string, string>>((acc, part) => {
    const idx = part.indexOf("=")
    if (idx <= 0) return acc
    const key = part.slice(0, idx).trim()
    const val = part.slice(idx + 1).trim()
    try {
      acc[key] = decodeURIComponent(val)
    } catch {
      acc[key] = val
    }
    return acc
  }, {})
}

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const cookies = parseCookieHeader(req.headers.cookie)
  let cookieConsentId: string | undefined
  if (cookies[CONSENT_COOKIE_NAME]) {
    try {
      const parsed = JSON.parse(cookies[CONSENT_COOKIE_NAME]) as {
        consent_id?: unknown
      }
      if (typeof parsed.consent_id === "string") {
        cookieConsentId = parsed.consent_id
      }
    } catch {
      // Ignore malformed cookie.
    }
  }

  const consentId =
    (typeof req.query.consent_id === "string" && req.query.consent_id) ||
    cookieConsentId

  res.setHeader("Cache-Control", "no-store")
  if (!consentId) {
    res.json({ consent: null, policy_version: DEFAULT_CONSENT_POLICY_VERSION })
    return
  }

  const service = req.scope.resolve<LuxeConsentService>(LUXE_CONSENT_MODULE)
  const records = await service.listConsentRecords({ consent_id: consentId })
  const latest = [...records].sort(
    (left, right) =>
      new Date(right.recorded_at).getTime() -
      new Date(left.recorded_at).getTime(),
  )[0]

  res.json({
    consent: latest ?? null,
    policy_version: DEFAULT_CONSENT_POLICY_VERSION,
  })
}

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const parsed = ConsentBodySchema.safeParse(req.body)
  if (!parsed.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, parsed.error.message)
  }

  const consentId = parsed.data.consent_id || randomUUID()
  const customerId =
    (
      req as MedusaRequest & {
        auth_context?: { actor_id?: string; actor_type?: string }
      }
    ).auth_context?.actor_type === "customer"
      ? ((
          req as MedusaRequest & { auth_context?: { actor_id?: string } }
        ).auth_context?.actor_id ?? null)
      : null

  const { result } = await recordConsentWorkflow(req.scope).run({
    input: {
      consent_id: consentId,
      customer_id: customerId,
      essential: true,
      analytics: parsed.data.analytics,
      advertising: parsed.data.advertising,
      policy_version:
        parsed.data.policy_version || DEFAULT_CONSENT_POLICY_VERSION,
      source: parsed.data.source || "banner",
    },
  })

  const cookieValue = JSON.stringify({
    consent_id: result.record.consent_id,
    essential: true,
    analytics: result.record.analytics,
    advertising: result.record.advertising,
    policy_version: result.record.policy_version,
    recorded_at: result.record.recorded_at,
  })

  res.setHeader(
    "Set-Cookie",
    `${CONSENT_COOKIE_NAME}=${encodeURIComponent(cookieValue)}; Path=/; Max-Age=15552000; SameSite=Lax`,
  )
  res.setHeader("Cache-Control", "no-store")
  res.status(201).json({ consent: result.record })
}
