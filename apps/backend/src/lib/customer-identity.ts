import { MedusaError } from "@medusajs/framework/utils"
import type {
  AuthContext,
  MedusaRequest,
} from "@medusajs/framework/http"

export function getAuthContext(req: MedusaRequest): AuthContext | undefined {
  return (
    req as MedusaRequest & {
      auth_context?: AuthContext
    }
  ).auth_context
}

export function requireCustomerId(req: MedusaRequest): string {
  const auth = getAuthContext(req)
  if (auth?.actor_type !== "customer" || !auth.actor_id) {
    throw new MedusaError(
      MedusaError.Types.UNAUTHORIZED,
      "Sign in to access this customer resource.",
    )
  }

  return auth.actor_id
}

export function getSearchSessionId(req: MedusaRequest): string | undefined {
  const value = req.headers["x-luxe-search-session"]
  return typeof value === "string" ? value : undefined
}
