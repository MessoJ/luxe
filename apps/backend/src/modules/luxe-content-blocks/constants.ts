export const LUXE_CONTENT_BLOCKS_MODULE = "luxeContentBlocks"
export const CONTENT_BLOCK_SLOTS = [
  "announcement_bar",
  "homepage_hero",
  "promo_banner",
] as const
export const CONTENT_BLOCK_STATUSES = ["draft", "published"] as const
export type ContentBlockSlot = (typeof CONTENT_BLOCK_SLOTS)[number]
export type ContentBlockStatus = (typeof CONTENT_BLOCK_STATUSES)[number]
