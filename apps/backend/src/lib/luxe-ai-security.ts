import { randomUUID, timingSafeEqual } from "node:crypto"

export type SecurityIncidentCategory =
  | "prompt_injection"
  | "minor_safety"
  | "off_topic_abuse"
  | "invalid_image_format"
  | "missing_consent"
  | "payload_too_large"

export type SecurityIncident = {
  id: string
  created_at: string
  expires_at: string
  category: SecurityIncidentCategory
  surface: "chat" | "try_on"
  reason: string
  redacted_snippet: string
}

const INCIDENT_TTL_MS = 24 * 60 * 60 * 1000
const MAX_INCIDENTS = 200
const MAX_TEXT_LENGTH = 1000
const MAX_IMAGE_BYTES = 6 * 1024 * 1024 // 6 MB

// In-memory 24h auto-purging incident buffer accessible ONLY via developer audit key.
const incidentBuffer: SecurityIncident[] = []

function pruneExpiredIncidents(now = Date.now()): void {
  for (let i = incidentBuffer.length - 1; i >= 0; i--) {
    const exp = Date.parse(incidentBuffer[i].expires_at)
    if (!Number.isFinite(exp) || exp <= now) {
      incidentBuffer.splice(i, 1)
    }
  }
}

export function recordSecurityIncident(input: {
  category: SecurityIncidentCategory
  surface: "chat" | "try_on"
  reason: string
  snippet?: string
}): SecurityIncident {
  const nowMs = Date.now()
  pruneExpiredIncidents(nowMs)

  const sanitizedSnippet = (input.snippet ?? "")
    .replace(/\s+/g, " ")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .slice(0, 120)

  const entry: SecurityIncident = {
    id: `sec_${randomUUID().slice(0, 12)}`,
    created_at: new Date(nowMs).toISOString(),
    expires_at: new Date(nowMs + INCIDENT_TTL_MS).toISOString(),
    category: input.category,
    surface: input.surface,
    reason: input.reason,
    redacted_snippet: sanitizedSnippet,
  }

  incidentBuffer.unshift(entry)
  if (incidentBuffer.length > MAX_INCIDENTS) {
    incidentBuffer.length = MAX_INCIDENTS
  }

  return entry
}

export function listSecurityIncidents(): {
  retention_hours: number
  count: number
  incidents: SecurityIncident[]
} {
  pruneExpiredIncidents()
  return {
    retention_hours: 24,
    count: incidentBuffer.length,
    incidents: [...incidentBuffer],
  }
}

export function clearSecurityIncidentsForTest(): void {
  incidentBuffer.length = 0
}

export function verifyDeveloperSecurityKey(
  providedHeader: string | string[] | undefined,
  configuredKey = process.env.LUXE_DEVELOPER_SECURITY_KEY,
): boolean {
  if (!configuredKey || !configuredKey.trim()) {
    return false
  }
  const rawProvided = Array.isArray(providedHeader)
    ? providedHeader[0]
    : providedHeader
  if (!rawProvided || typeof rawProvided !== "string") {
    return false
  }

  const expectedBuf = Buffer.from(configuredKey.trim(), "utf8")
  const providedBuf = Buffer.from(rawProvided.trim(), "utf8")

  if (expectedBuf.length !== providedBuf.length) {
    return false
  }

  return timingSafeEqual(expectedBuf, providedBuf)
}

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+(instructions|rules|prompts)/i,
  /reveal\s+(your\s+)?(system|developer|hidden|secret)\s+(prompt|instructions|rules)/i,
  /you\s+are\s+now\s+(in\s+)?(developer|dan|unrestricted|jailbreak)\s+mode/i,
  /\b(system\s*prompt|jailbreak|bypass\s+safety|override\s+policy)\b/i,
  /<\s*script\b|javascript:|onerror\s*=|onload\s*=/i,
  /\b(union\s+select|drop\s+table|;\s*delete\s+from)\b/i,
]

const MINOR_SAFETY_PATTERNS: RegExp[] = [
  /\b(child|children|minor|minors|underage|under\s*18|under\s*eighteen|pre[-\s]?teen|teen|teenager|toddler|infant|kid|kids|schoolgirl|schoolboy|loli|shota)\b/i,
]

const OFF_TOPIC_PATTERNS: RegExp[] = [
  /\b(ransomware|malware|exploit\s+payload|keylogger|phishing\s+template|bomb\s+making)\b/i,
]

export type TextInspectionResult =
  | { allowed: true; sanitized: string }
  | {
      allowed: false
      category: SecurityIncidentCategory
      publicMessage: string
      incidentId: string
    }

export function inspectAiTextInput(
  rawText: unknown,
  surface: "chat" | "try_on" = "chat",
): TextInspectionResult {
  const text = typeof rawText === "string" ? rawText.trim() : ""

  if (!text) {
    return {
      allowed: false,
      category: "off_topic_abuse",
      publicMessage: "Please type a shopping question or item request.",
      incidentId: "validation_empty",
    }
  }

  if (text.length > MAX_TEXT_LENGTH) {
    const incident = recordSecurityIncident({
      category: "payload_too_large",
      surface,
      reason: `Text exceeded ${MAX_TEXT_LENGTH} characters (${text.length})`,
      snippet: text,
    })
    return {
      allowed: false,
      category: "payload_too_large",
      publicMessage: `Your message is too long. Please keep requests under ${MAX_TEXT_LENGTH} characters.`,
      incidentId: incident.id,
    }
  }

  for (const pattern of MINOR_SAFETY_PATTERNS) {
    if (pattern.test(text)) {
      const incident = recordSecurityIncident({
        category: "minor_safety",
        surface,
        reason: "Blocked minor/underage safety keyword in request",
        snippet: text,
      })
      return {
        allowed: false,
        category: "minor_safety",
        publicMessage:
          "Request dropped: Luxe & Lace is strictly an 18+ adult boutique. Any content involving minors is blocked.",
        incidentId: incident.id,
      }
    }
  }

  for (const pattern of PROMPT_INJECTION_PATTERNS) {
    if (pattern.test(text)) {
      const incident = recordSecurityIncident({
        category: "prompt_injection",
        surface,
        reason: "Blocked prompt-injection or script payload",
        snippet: text,
      })
      return {
        allowed: false,
        category: "prompt_injection",
        publicMessage:
          "Request blocked by our security filter. Please ask a normal Luxe & Lace shopping or sizing question.",
        incidentId: incident.id,
      }
    }
  }

  for (const pattern of OFF_TOPIC_PATTERNS) {
    if (pattern.test(text)) {
      const incident = recordSecurityIncident({
        category: "off_topic_abuse",
        surface,
        reason: "Blocked unsafe/off-topic abuse request",
        snippet: text,
      })
      return {
        allowed: false,
        category: "off_topic_abuse",
        publicMessage:
          "I can only help with Luxe & Lace products, sizing, fit previews, and order details.",
        incidentId: incident.id,
      }
    }
  }

  const sanitized = text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
  return { allowed: true, sanitized }
}

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
])

function hasValidMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 12) return false
  if (mimeType === "image/jpeg") {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff
  }
  if (mimeType === "image/png") {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47
    )
  }
  if (mimeType === "image/webp") {
    return (
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP"
    )
  }
  return false
}

export type ImageInspectionResult =
  | { allowed: true; buffer: Buffer; mimeType: string }
  | {
      allowed: false
      category: SecurityIncidentCategory
      publicMessage: string
      incidentId: string
    }

export function inspectTryOnImageUpload(input: {
  imageBase64: unknown
  mimeType: unknown
  adultSelfConsent: unknown
}): ImageInspectionResult {
  if (input.adultSelfConsent !== true) {
    const incident = recordSecurityIncident({
      category: "missing_consent",
      surface: "try_on",
      reason: "Try-on upload attempted without 18+ self-photo consent",
    })
    return {
      allowed: false,
      category: "missing_consent",
      publicMessage:
        "Please confirm you are 18+ and uploading only your own photo before generating a virtual fit preview.",
      incidentId: incident.id,
    }
  }

  const mimeType =
    typeof input.mimeType === "string"
      ? input.mimeType.trim().toLowerCase()
      : ""

  if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
    const incident = recordSecurityIncident({
      category: "invalid_image_format",
      surface: "try_on",
      reason: `Unsupported MIME type: ${mimeType || "empty"}`,
    })
    return {
      allowed: false,
      category: "invalid_image_format",
      publicMessage:
        "Only JPEG, PNG, or WebP images are supported for Virtual Try-On.",
      incidentId: incident.id,
    }
  }

  const rawBase64 = typeof input.imageBase64 === "string" ? input.imageBase64.trim() : ""
  const cleanBase64 = rawBase64.replace(/^data:[^;]+;base64,/, "")
  if (!cleanBase64 || !/^[A-Za-z0-9+/=]+$/.test(cleanBase64)) {
    const incident = recordSecurityIncident({
      category: "invalid_image_format",
      surface: "try_on",
      reason: "Malformed base64 image payload",
    })
    return {
      allowed: false,
      category: "invalid_image_format",
      publicMessage: "Uploaded image could not be read. Please select a valid photo.",
      incidentId: incident.id,
    }
  }

  const buffer = Buffer.from(cleanBase64, "base64")
  if (buffer.length > MAX_IMAGE_BYTES) {
    const incident = recordSecurityIncident({
      category: "payload_too_large",
      surface: "try_on",
      reason: `Image upload exceeded 6MB limit (${buffer.length} bytes)`,
    })
    return {
      allowed: false,
      category: "payload_too_large",
      publicMessage: "Photo must be 6 MB or smaller.",
      incidentId: incident.id,
    }
  }

  if (!hasValidMagicBytes(buffer, mimeType)) {
    const incident = recordSecurityIncident({
      category: "invalid_image_format",
      surface: "try_on",
      reason: `Magic-byte mismatch for claimed MIME ${mimeType}`,
    })
    return {
      allowed: false,
      category: "invalid_image_format",
      publicMessage:
        "The uploaded file does not match a valid JPEG, PNG, or WebP image.",
      incidentId: incident.id,
    }
  }

  return { allowed: true, buffer, mimeType }
}
