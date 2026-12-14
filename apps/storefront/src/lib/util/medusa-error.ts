import { formatCustomerError } from "@lib/util/checkout-error"

type MedusaError = {
  response?: {
    data: { message?: string } | string
    status: number
    headers: unknown
  }
  request?: unknown
  message?: string
  config?: { url: string; baseURL: string }
}

export default function medusaError(error: unknown): never {
  const err = error as MedusaError
  if (err.response) {
    const u = new URL(err.config?.url ?? "", err.config?.baseURL ?? "")
    console.error("Resource:", u.toString())
    console.error("Response data:", err.response.data)
    console.error("Status code:", err.response.status)
    console.error("Headers:", err.response.headers)

    const data = err.response.data
    const rawMessage =
      typeof data === "object" && data !== null
        ? data.message || String(data)
        : String(data || "")

    const formatted = formatCustomerError(
      rawMessage || `status ${err.response.status}`,
      "We couldn't complete that request. Please check your details and try again.",
    )
    const normalized =
      formatted.charAt(0).toUpperCase() + formatted.slice(1)
    throw new Error(
      /[.!?]$/.test(normalized) ? normalized : `${normalized}.`,
    )
  } else if (err.request) {
    console.error("Medusa request received no response:", err.request)
    throw new Error(
      "We're having trouble connecting right now. Your bag and details are safe — please try again in a moment.",
    )
  } else {
    console.error("Medusa request setup error:", err.message)
    throw new Error(
      formatCustomerError(
        err.message,
        "We couldn't complete that request right now. Please try again in a moment.",
      ),
    )
  }
}
