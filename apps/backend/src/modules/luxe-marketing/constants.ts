export const LUXE_MARKETING_MODULE = "luxeMarketing"
export const MARKETING_SETTINGS_KEY = "marketing"
export const TRACKING_EVENT_NAMES = [
  "ViewContent",
  "AddToCart",
  "InitiateCheckout",
  "Purchase",
] as const
export type TrackingEventName = (typeof TRACKING_EVENT_NAMES)[number]
