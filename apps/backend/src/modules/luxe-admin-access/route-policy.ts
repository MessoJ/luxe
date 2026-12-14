import type { AdminPermission } from "./permissions"

const ADMIN_RESOURCE_PERMISSION: Record<string, string> = {
  products: "product",
  "catalog-3d": "product",
  "product-categories": "product_category",
  collections: "product_collection",
  "product-options": "product_option",
  "product-variants": "product_variant",
  inventory: "inventory_level",
  "inventory-items": "inventory_item",
  "stock-locations": "stock_location",
  orders: "order",
  customers: "customer",
  fulfillments: "fulfillment",
  returns: "return",
  exchanges: "return",
  promotions: "promotion",
  campaigns: "campaign",
  users: "user",
  invites: "invite",
  "api-keys": "api_key",
  "luxe-payments": "payment",
  reviews: "review",
  looks: "look",
  "media-assets": "media_asset",
  uploads: "media_asset",
  "storefront-settings": "storefront_settings",
  "whatsapp-alerts": "storefront_settings",
  "customer-data-deletion-requests": "customer_data_request",
  "search-analytics": "search_analytics",
  "search-history": "search_history",
  "wishlist-items": "wishlist",
  "admin-access": "admin_access",
  "audit-log": "audit_log",
  "audit-logs": "audit_log",
  "content-blocks": "content_block",
  "sale-schedules": "sale_schedule",
}

const ADMIN_READ_ONLY_ENDPOINTS = new Set([
  "users/me",
  "stores",
  "regions",
  "sales-channels",
  "shipping-options",
  "stock-locations",
  "payment-providers",
  "fulfillment-providers",
  "notification-providers",
  "workflows",
  "translations",
  "notifications",
  "uploads/presigned-urls",
  "auth",
  "modules",
  "cloud/announcements",
  "search-indexes",
])

const ADMIN_READ_ONLY_PREFIXES = new Set(["layouts", "views"])

const toOperation = (method: string, action?: string) => {
  if (action === "cancel") return "cancel"
  if (action === "refund") return "refund"
  if (action === "fulfill" || action === "ship") return "fulfill"
  if (action === "reconcile") return "reconcile"
  if (action === "approve" || action === "confirm" || action === "receive") return "approve"
  if (action === "refuse" || action === "cancel-request") return "refuse"
  if (action === "track" || action === "tracking") {
    return method === "GET" ? "read" : "update"
  }
  if (["moderate", "publish", "unpublish", "resolve", "complete"].includes(action ?? "")) {
    return action === "moderate" ? "moderate" : "resolve"
  }
  if (method === "GET" || method === "HEAD") return "read"
  if (method === "DELETE") return "delete"
  if (method === "POST" || method === "PATCH") return "update"
  return undefined
}

/** Fail-closed mapping for Admin API endpoints. Unknown endpoints are denied. */
export const permissionForAdminRequest = (
  method: string,
  pathname: string,
): AdminPermission | undefined => {
  const segments = pathname.replace(/^\/admin\/?/, "").split("/").filter(Boolean)
  if (!segments.length) return "admin:read"

  const endpoint = segments.join("/")
  if (endpoint === "admin-access/me") {
    return method === "GET" ? "admin:read" : undefined
  }
  if (segments[0] === "notifications" && (method === "GET" || method === "HEAD")) {
    return "admin:read"
  }
  if (
    ADMIN_READ_ONLY_ENDPOINTS.has(endpoint) ||
    ADMIN_READ_ONLY_PREFIXES.has(segments[0])
  ) {
    return method === "GET" || method === "HEAD" ? "admin:read" : undefined
  }

  if (endpoint === "admin-access/roles" || endpoint.startsWith("admin-access/roles/")) {
    const action = segments.at(-1)
    if (segments.length > 2 && action !== segments[1]) {
      return method === "GET" ? "admin_access:manage" : "admin_access:manage"
    }
    return "admin_access:manage"
  }
  if (endpoint === "admin-access/users" || endpoint.startsWith("admin-access/users/")) {
    return "admin_access:manage"
  }
  if (endpoint.startsWith("audit-log") || endpoint.startsWith("audit-logs")) {
    return method === "GET" ? "audit_log:read" : undefined
  }

  if (segments[0] === "marketing") {
    if (segments[1] === "settings") {
      return "marketing_settings:manage"
    }
    return method === "GET" ? "marketing_report:read" : "marketing_report:manage"
  }
  if (segments[0] === "analytics" && segments[1] === "dashboard") {
    return method === "GET" ? "dashboard:read" : undefined
  }
  if (segments[0] === "content-blocks" && segments[1] === "reorder") {
    return method === "POST" ? "content_block:update" : undefined
  }

  const resource = ADMIN_RESOURCE_PERMISSION[segments[0]]
  if (!resource) return undefined
  if (segments[0] === "orders" && segments.includes("tracking")) {
    return method === "GET" ? "shipment:read" : "shipment:update"
  }
  if (endpoint === "storefront-settings" || segments[0] === "storefront-settings") {
    return method === "GET" ? "storefront_settings:read" : "storefront_settings:update"
  }
  if (segments[0] === "reviews" && method !== "GET") return "review:moderate"
  if (segments[0] === "wishlist-items" && method === "POST") return "wishlist:update"
  const action = segments.find((segment) =>
    ["cancel", "refund", "fulfill", "ship", "reconcile", "approve", "confirm", "refuse", "cancel-request", "tracking", "track", "moderate", "publish", "unpublish", "resolve", "complete"].includes(segment),
  )
  let operation = toOperation(method, action)
  if (method === "POST" && !action && segments.length === 1) {
    operation = "create"
  }
  return operation ? `${resource}:${operation}` as AdminPermission : undefined
}
