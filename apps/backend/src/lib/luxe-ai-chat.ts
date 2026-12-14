import type { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  QueryContext,
} from "@medusajs/framework/utils"
import { LUXE_LOOKS_MODULE } from "../modules/luxe-looks/constants"
import type LuxeLooksModuleService from "../modules/luxe-looks/service"

export type AiRecommendedVariant = {
  id: string
  title: string
  price_kes: number | null
  color: string | null
  size: string | null
  in_stock: boolean
}

export type AiRecommendedProduct = {
  id: string
  title: string
  handle: string
  thumbnail: string | null
  description: string | null
  categories: string[]
  min_price_kes: number | null
  colors: string[]
  sizes: string[]
  variants: AiRecommendedVariant[]
  suggested_color: string | null
  suggested_size: string | null
  suggested_quantity: number
}

export type AiRecommendedLook = {
  id: string
  title: string
  handle: string
  bundle_price_kes: number
  product_ids: string[]
}

export type AiChatMessageHistory = {
  role: "user" | "assistant"
  content: string
}

export type AiChatResponse = {
  mode: "live_gemini" | "sandbox"
  reply: string
  products: AiRecommendedProduct[]
  suggested_action:
    | "browse"
    | "add_to_cart"
    | "open_order_details"
    | "open_tryon"
    | "size_help"
  quick_replies: string[]
}

type RawOptionValue = {
  value?: string | null
  option?: { title?: string | null } | null
}

type RawVariant = {
  id: string
  title?: string | null
  manage_inventory?: boolean | null
  allow_backorder?: boolean | null
  inventory_items?: Array<{
    inventory?: {
      location_levels?: Array<{
        stocked_quantity?: number | null
        reserved_quantity?: number | null
      } | null> | null
    } | null
  } | null> | null
  calculated_price?: {
    calculated_amount?: number | null
  } | null
  options?: RawOptionValue[] | null
}

type RawProduct = {
  id: string
  title: string
  handle: string
  description?: string | null
  thumbnail?: string | null
  status?: string | null
  categories?: ({ name?: string | null } | null)[] | null
  options?: ({ title?: string | null; values?: ({ value?: string | null } | null)[] | null } | null)[] | null
  variants?: RawVariant[] | null
}

function getOptionValue(
  variant: RawVariant,
  matchTitle: string,
): string | null {
  const opt = (variant.options ?? []).find((o) =>
    (o?.option?.title ?? "").toLowerCase().includes(matchTitle),
  )
  return opt?.value ?? null
}

function getSizeLabel(variant: RawVariant): string | null {
  const opts = variant.options ?? []
  const sizeOpt = opts.find((o) =>
    (o?.option?.title ?? "").toLowerCase().includes("size"),
  )
  if (sizeOpt?.value) return sizeOpt.value

  const bandOpt = opts.find((o) =>
    (o?.option?.title ?? "").toLowerCase().includes("band"),
  )
  const cupOpt = opts.find((o) =>
    (o?.option?.title ?? "").toLowerCase().includes("cup"),
  )
  if (bandOpt?.value && cupOpt?.value) {
    return `${bandOpt.value}${cupOpt.value}`
  }

  const nonColorValues = opts
    .filter((o) => !(o?.option?.title ?? "").toLowerCase().includes("col"))
    .map((o) => o?.value)
    .filter((v): v is string => Boolean(v))

  return nonColorValues.length ? nonColorValues.join(" / ") : null
}

function isVariantInStock(variant: RawVariant): boolean {
  if (variant.manage_inventory === false || variant.allow_backorder === true) {
    return true
  }
  const levels = (variant.inventory_items ?? []).flatMap(
    (item) => item?.inventory?.location_levels ?? [],
  )
  if (!levels.length) return true
  const available = levels.reduce((sum, lvl) => {
    const stocked = Number(lvl?.stocked_quantity ?? 0)
    const reserved = Number(lvl?.reserved_quantity ?? 0)
    return sum + Math.max(0, stocked - reserved)
  }, 0)
  return available > 0
}

async function loadCatalogSnapshot(
  container: MedusaContainer,
): Promise<AiRecommendedProduct[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product",
    fields: [
      "id",
      "title",
      "handle",
      "description",
      "thumbnail",
      "status",
      "categories.name",
      "options.title",
      "options.values.value",
      "variants.id",
      "variants.title",
      "variants.manage_inventory",
      "variants.allow_backorder",
      "variants.inventory_items.inventory.location_levels.stocked_quantity",
      "variants.inventory_items.inventory.location_levels.reserved_quantity",
      "variants.calculated_price.calculated_amount",
      "variants.options.value",
      "variants.options.option.title",
    ],
    context: {
      variants: {
        calculated_price: QueryContext({ currency_code: "kes" }),
      },
    },
    filters: {
      status: "published",
    },
  })

  const rawProducts = (data ?? []) as unknown as RawProduct[]
  return rawProducts.map((p) => {
    const variants: AiRecommendedVariant[] = (p.variants ?? []).map((v) => ({
      id: v.id,
      title: v.title ?? "",
      price_kes:
        typeof v.calculated_price?.calculated_amount === "number"
          ? v.calculated_price.calculated_amount
          : null,
      color: getOptionValue(v, "col"),
      size: getSizeLabel(v),
      in_stock: isVariantInStock(v),
    }))

    const prices = variants
      .map((v) => v.price_kes)
      .filter((n): n is number => typeof n === "number" && Number.isFinite(n))
    const minPrice = prices.length ? Math.min(...prices) : null

    const colorSet = new Set<string>()
    const sizeSet = new Set<string>()
    for (const v of variants) {
      if (v.color) colorSet.add(v.color)
      if (v.size) sizeSet.add(v.size)
    }

    const categories = (p.categories ?? [])
      .map((c) => c?.name)
      .filter((n): n is string => Boolean(n))

    const firstInStock = variants.find((v) => v.in_stock) ?? variants[0]

    return {
      id: p.id,
      title: p.title,
      handle: p.handle,
      thumbnail: p.thumbnail ?? null,
      description: p.description ?? null,
      categories,
      min_price_kes: minPrice,
      colors: Array.from(colorSet),
      sizes: Array.from(sizeSet),
      variants,
      suggested_color: firstInStock?.color ?? null,
      suggested_size: firstInStock?.size ?? null,
      suggested_quantity: 1,
    }
  })
}

async function loadPublishedLooks(
  container: MedusaContainer,
): Promise<AiRecommendedLook[]> {
  try {
    const service = container.resolve<LuxeLooksModuleService>(LUXE_LOOKS_MODULE)
    const [unsortedLooks, items] = await Promise.all([
      service.listLooks({ status: "published" }),
      service.listLookItems(),
    ])
    return unsortedLooks
      .sort((left, right) => left.sort_order - right.sort_order)
      .map((look) => ({
        id: look.id,
        title: look.title,
        handle: look.handle,
        bundle_price_kes: Number(look.bundle_price_kes ?? 0),
        product_ids: items
          .filter((item) => item.look_id === look.id)
          .sort((left, right) => left.position - right.position)
          .map((item) => item.product_id),
      }))
  } catch {
    return []
  }
}

export function splitShoppingClauses(message: string): string[] {
  const parts = message
    .split(/\s+(?:and|plus)\s+|[,;+&]+/i)
    .map((part) => part.trim())
    .filter((part) => part.replace(/[^a-z0-9]/gi, "").length >= 3)

  return parts.length >= 2 ? parts : [message.trim()]
}

function normalizeSizeToken(value: string): string {
  return value.toLowerCase().replace(/[\s/]+/g, "")
}

export function extractRequestedPreferences(
  message: string,
  product: AiRecommendedProduct,
): { color: string | null; size: string | null; quantity: number } {
  const lower = message.toLowerCase()
  const firstInStock =
    product.variants.find((v) => v.in_stock) ?? product.variants[0]

  const color =
    product.colors.find((c) => lower.includes(c.toLowerCase())) ??
    firstInStock?.color ??
    product.colors[0] ??
    null

  const compactMsg = normalizeSizeToken(message)
  const matchedSize =
    product.sizes.find((s) =>
      new RegExp(
        `\\b${s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
        "i",
      ).test(message),
    ) ??
    product.sizes.find((s) => {
      const compactSize = normalizeSizeToken(s)
      return compactSize.length >= 2 && compactMsg.includes(compactSize)
    })

  const inStockForColor = product.variants.find(
    (v) => v.in_stock && (!color || v.color === color),
  )

  const size =
    matchedSize ??
    inStockForColor?.size ??
    firstInStock?.size ??
    product.sizes[0] ??
    null

  const WORD_NUMBERS: Record<string, number> = {
    two: 2,
    three: 3,
    four: 4,
    five: 5,
  }

  let quantity = 1
  const digitQtyMatch =
    message.match(/\bqty\s*[:=]?\s*([1-9]|10)\b/i) ||
    message.match(
      /\b([1-9]|10)\s*(?:x|pieces?|pcs?|items?|packs?|pairs?|bras?|panties?|panty|thongs?|briefs?|sets?|pajamas?|boxers?|boyshorts?|bralettes?)\b/i,
    ) ||
    message.match(
      /\b([1-9]|10)\s+(?:[a-z]+\s+){0,2}(?:bra|bras|pantie|panties|panty|thong|thongs|brief|briefs|set|sets|pajama|pajamas|boxer|boxers|boyshort|boyshorts|bralette|bralettes|g-string)\b/i,
    )

  if (digitQtyMatch) {
    const parsedQty = Number.parseInt(digitQtyMatch[1], 10)
    if (Number.isFinite(parsedQty) && parsedQty >= 1 && parsedQty <= 10) {
      quantity = parsedQty
    }
  } else {
    const wordQtyMatch = lower.match(
      /\b(two|three|four|five)\s+(?:pieces?|pcs?|items?|packs?|pairs?|(?:[a-z]+\s+){0,2}(?:bra|bras|pantie|panties|panty|thong|thongs|brief|briefs|set|sets|pajama|pajamas|boxer|boxers|boyshort|boyshorts|bralette|bralettes|g-string))\b/i,
    )
    if (wordQtyMatch && WORD_NUMBERS[wordQtyMatch[1].toLowerCase()]) {
      quantity = WORD_NUMBERS[wordQtyMatch[1].toLowerCase()]
    }
  }

  return { color, size, quantity }
}

function scoreProductMatch(
  product: AiRecommendedProduct,
  message: string,
): number {
  const lower = message.toLowerCase()
  const tokens = lower
    .split(/[^a-z0-9]+/)
    .filter(
      (t) =>
        t.length >= 2 &&
        ![
          "me",
          "in",
          "for",
          "and",
          "the",
          "show",
          "want",
          "buy",
          "need",
          "can",
          "you",
          "with",
          "add",
          "to",
          "bag",
          "cart",
          "size",
          "color",
          "colour",
          "pieces",
          "piece",
          "pcs",
          "plus",
        ].includes(t),
    )

  const haystack =
    `${product.title} ${product.handle} ${product.categories.join(" ")} ${product.colors.join(" ")} ${product.description ?? ""}`.toLowerCase()

  let score = 0
  for (const token of tokens) {
    const singular = token.endsWith("s") && token.length > 3 ? token.slice(0, -1) : token
    if (
      product.title.toLowerCase().includes(token) ||
      product.title.toLowerCase().includes(singular)
    ) {
      score += 6
    }
    if (
      product.categories.some(
        (c) =>
          c.toLowerCase().includes(token) || c.toLowerCase().includes(singular),
      )
    ) {
      score += 4
    }
    if (product.colors.some((c) => c.toLowerCase().includes(token))) score += 3
    if (haystack.includes(token) || haystack.includes(singular)) score += 2
  }
  return score
}

function resolveFaqReply(message: string): AiChatResponse | null {
  const lower = message.toLowerCase()

  if (/\b(discreet|plain parcel|packaging|privacy|sender name|outer box)\b/i.test(lower)) {
    return {
      mode: "sandbox",
      reply:
        "Every Luxe & Lace parcel ships in plain, unbranded outer packaging with neutral sender details — no lingerie labels, imagery, or product names appear on the box or shipping slip.",
      products: [],
      suggested_action: "browse",
      quick_replies: ["Show seamless bras", "Show satin pajamas", "Fill order details"],
    }
  }

  if (/\b(m-?pesa|stk|paystack|payment|how do i pay|till|paybill)\b/i.test(lower)) {
    return {
      mode: "sandbox",
      reply:
        "We support instant M-Pesa STK Push and Paystack cards on the secure checkout page. Add your pieces and delivery details here in chat first, then tap Continue to Checkout to complete payment.",
      products: [],
      suggested_action: "browse",
      quick_replies: ["Fill order details", "Show seamless bras", "Need discreet parcel info"],
    }
  }

  if (/\b(return|exchange|refund|hygiene seal)\b/i.test(lower)) {
    return {
      mode: "sandbox",
      reply:
        "Unworn items with their original tags and intact hygiene seal can be submitted for return or exchange within 7 days of delivery from your Account Orders or Returns page.",
      products: [],
      suggested_action: "browse",
      quick_replies: ["Show seamless bras", "Show fit & size help", "Fill order details"],
    }
  }

  if (/\b(delivery|shipping|rider|mtaani|mombasa|kisumu|eldoret|nairobi|how fast|how long)\b/i.test(lower)) {
    return {
      mode: "sandbox",
      reply:
        "Nairobi orders placed before the daily cutoff arrive same-day or next business day via doorstep rider or Pick-Up Mtaani, and upcountry Kenya towns arrive in 1–3 business days via courier.",
      products: [],
      suggested_action: "browse",
      quick_replies: ["Fill order details", "Need discreet parcel info", "Show seamless bras"],
    }
  }

  return null
}

function matchCuratedLook(
  message: string,
  catalog: AiRecommendedProduct[],
  looks: AiRecommendedLook[],
): { look: AiRecommendedLook; products: AiRecommendedProduct[] } | null {
  if (!looks.length) return null
  const lower = message.toLowerCase()
  const directLook = looks.find(
    (look) =>
      lower.includes(look.title.toLowerCase()) ||
      lower.includes(look.handle.toLowerCase()),
  )
  const wantsLookIntent =
    /\b(shop the look|complete look|full look|matching look|bundle look|curated look|outfit set)\b/i.test(
      lower,
    )

  const chosenLook = directLook ?? (wantsLookIntent ? looks[0] : null)
  if (!chosenLook) return null

  const catalogById = new Map(catalog.map((p) => [p.id, p]))
  const products = chosenLook.product_ids
    .map((pid) => catalogById.get(pid))
    .filter((p): p is AiRecommendedProduct => Boolean(p))
    .map((product) => {
      const prefs = extractRequestedPreferences(message, product)
      return {
        ...product,
        suggested_color: prefs.color,
        suggested_size: prefs.size,
        suggested_quantity: prefs.quantity,
      }
    })

  return products.length ? { look: chosenLook, products } : null
}

export function buildSandboxChatResponse(
  message: string,
  catalog: AiRecommendedProduct[],
  looks: AiRecommendedLook[] = [],
): AiChatResponse {
  const lower = message.toLowerCase()

  const wantsOrderDetails =
    /\b(checkout|order details|delivery details|shipping details|fill details|ready to pay|confirm order)\b/i.test(
      lower,
    )
  const wantsTryOn = /\b(try[\s-]?on|upload|photo|how it looks on me)\b/i.test(
    lower,
  )
  const wantsSizeHelp = /\b(size|fit|measurement|band|cup|cm|inches)\b/i.test(
    lower,
  )
  const wantsAddToCart = /\b(add|put|pick|select|bag|cart)\b/i.test(lower)

  const maxBudgetMatch = lower.match(/\bunder\s*(?:kes|ksh)?\s*(\d{3,5})\b/i)
  const maxBudget = maxBudgetMatch
    ? Number.parseInt(maxBudgetMatch[1], 10)
    : null

  let candidates = catalog
  if (maxBudget !== null && Number.isFinite(maxBudget)) {
    candidates = candidates.filter(
      (p) => p.min_price_kes !== null && p.min_price_kes <= maxBudget,
    )
  }

  const ranked = candidates
    .map((p) => ({ product: p, score: scoreProductMatch(p, message) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)

  if (
    /^\s*(hi|hello|hey|habari|jambo|good\s+(?:morning|afternoon|evening))[!.,\s]*$/i.test(
      message,
    )
  ) {
    return {
      mode: "sandbox",
      reply:
        "Hello! Welcome to Luxe & Lace Kenya. Tell me what style, colour, size, or budget you're shopping for — I can recommend pieces, add sets to your bag, or help preview your fit.",
      products: [],
      suggested_action: "browse",
      quick_replies: [
        "Show seamless bras",
        "Show satin pajamas",
        "Fill order details",
      ],
    }
  }

  if (wantsOrderDetails) {
    return {
      mode: "sandbox",
      reply:
        "Let's confirm your delivery details below so your bag is ready. Once you save and confirm, tap Continue to Checkout to complete M-Pesa or Paystack payment outside chat.",
      products: [],
      suggested_action: "open_order_details",
      quick_replies: ["Show my picks", "Need discreet parcel info"],
    }
  }

  if (ranked.length === 0 && !wantsTryOn && maxBudget === null) {
    const faq = resolveFaqReply(message)
    if (faq) return faq
  }

  const curated = matchCuratedLook(message, candidates, looks)
  if (curated) {
    return {
      mode: "sandbox",
      reply: `I pulled together our "${curated.look.title}" curated set (bundle KES ${curated.look.bundle_price_kes.toLocaleString("en-KE")}). Pick each piece's colour, size, and quantity below or tap Add all to bag.`,
      products: curated.products,
      suggested_action: "add_to_cart",
      quick_replies: ["Try on a piece", "Fill order details", "Show seamless bras"],
    }
  }

  const clauses = splitShoppingClauses(message)
  let picked: AiRecommendedProduct[] = []

  if (clauses.length >= 2) {
    const usedIds = new Set<string>()
    for (const clause of clauses) {
      const clauseRanked = candidates
        .map((p) => ({ product: p, score: scoreProductMatch(p, clause) }))
        .filter((item) => item.score > 0 && !usedIds.has(item.product.id))
        .sort((a, b) => b.score - a.score)

      if (clauseRanked.length > 0) {
        const chosen = clauseRanked[0].product
        usedIds.add(chosen.id)
        const prefs = extractRequestedPreferences(clause, chosen)
        picked.push({
          ...chosen,
          suggested_color: prefs.color,
          suggested_size: prefs.size,
          suggested_quantity: prefs.quantity,
        })
      }
      if (picked.length >= 4) break
    }
  }

  if (picked.length === 0) {
    picked = (ranked.length ? ranked.map((r) => r.product) : candidates)
      .slice(0, 3)
      .map((product) => {
        const prefs = extractRequestedPreferences(message, product)
        return {
          ...product,
          suggested_color: prefs.color,
          suggested_size: prefs.size,
          suggested_quantity: prefs.quantity,
        }
      })
  }

  if (wantsTryOn) {
    return {
      mode: "sandbox",
      reply:
        "You can preview any wearable item in Virtual Try-On below. Please confirm you are 18+ and uploading only your own photo—uploads are verified by our security filter and discarded immediately after previewing.",
      products: picked,
      suggested_action: "open_tryon",
      quick_replies: ["Show seamless bras", "Fill order details"],
    }
  }

  if (wantsSizeHelp && picked.length === 0) {
    return {
      mode: "sandbox",
      reply:
        "For seamless bras and bralettes, XS/S fits 32A–34B, M fits 34C–36B, L fits 36C–38D, and XL/XXL fits 38DD+. Tell me what style you're shopping for and I'll pre-select your size!",
      products: catalog.slice(0, 3),
      suggested_action: "size_help",
      quick_replies: ["Show seamless bras", "Show lace sets", "Try on a piece"],
    }
  }

  if (picked.length === 0) {
    return {
      mode: "sandbox",
      reply:
        "I couldn't find an exact match under those filters, so here are popular pieces from our live catalog. Pick any colour, size, and quantity right inside the card!",
      products: catalog.slice(0, 3),
      suggested_action: "browse",
      quick_replies: ["Show seamless bras", "Show satin pajamas", "Fill order details"],
    }
  }

  const names = picked.map((p) => p.title).join(", ")
  const reply = wantsAddToCart
    ? `I matched ${names} from our live Kenya catalog and pre-selected your colour, size, and quantity below. Tap "Add to bag" on any piece, then fill your order details when ready.`
    : `Here are the closest matches from Luxe & Lace: ${names}. Choose colour, size, and quantity right on the card to add directly to your bag.`

  return {
    mode: "sandbox",
    reply,
    products: picked,
    suggested_action: wantsAddToCart ? "add_to_cart" : "browse",
    quick_replies: [
      "Add more pieces",
      "Try on a piece",
      "Fill order details",
    ],
  }
}

export type GeminiStructuredPick = {
  handle: string
  color?: string | null
  size?: string | null
  quantity?: number
}

export function applyGeminiStructuredPicks(
  parsed: {
    reply?: string
    items?: GeminiStructuredPick[]
    product_handles?: string[]
    suggested_action?: AiChatResponse["suggested_action"]
    quick_replies?: string[]
  },
  message: string,
  catalog: AiRecommendedProduct[],
): AiRecommendedProduct[] {
  const catalogByHandle = new Map(catalog.map((p) => [p.handle, p]))
  const structuredItems: GeminiStructuredPick[] =
    Array.isArray(parsed.items) && parsed.items.length > 0
      ? parsed.items
      : (parsed.product_handles ?? []).map((handle) => ({ handle }))

  const matchedProducts: AiRecommendedProduct[] = []
  const seen = new Set<string>()

  for (const item of structuredItems) {
    const product = catalogByHandle.get(item.handle)
    if (!product || seen.has(product.id)) continue
    seen.add(product.id)

    const fallbackPrefs = extractRequestedPreferences(message, product)
    const validatedColor =
      item.color &&
      product.colors.find(
        (c) => c.toLowerCase() === item.color?.trim().toLowerCase(),
      )
    const validatedSize =
      item.size &&
      product.sizes.find(
        (s) => s.toLowerCase() === item.size?.trim().toLowerCase(),
      )
    const parsedQty =
      typeof item.quantity === "number" && Number.isFinite(item.quantity)
        ? Math.max(1, Math.min(10, Math.round(item.quantity)))
        : fallbackPrefs.quantity

    matchedProducts.push({
      ...product,
      suggested_color: validatedColor ?? fallbackPrefs.color,
      suggested_size: validatedSize ?? fallbackPrefs.size,
      suggested_quantity: parsedQty,
    })

    if (matchedProducts.length >= 4) break
  }

  return matchedProducts
}

export function buildGeminiContents(
  history: AiChatMessageHistory[],
  message: string,
): Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> {
  const combined: Array<{ role: "user" | "model"; text: string }> = [
    ...history.slice(-6).map((h) => ({
      role: (h.role === "assistant" ? "model" : "user") as "user" | "model",
      text: h.content,
    })),
    { role: "user", text: message },
  ]

  while (combined.length > 0 && combined[0].role !== "user") {
    combined.shift()
  }

  const normalized: Array<{ role: "user" | "model"; text: string }> = []
  for (const entry of combined) {
    const trimmed = entry.text.trim()
    if (!trimmed) continue
    const last = normalized[normalized.length - 1]
    if (last && last.role === entry.role) {
      last.text = `${last.text}\n${trimmed}`
    } else {
      normalized.push({ role: entry.role, text: trimmed })
    }
  }

  return normalized.map((entry) => ({
    role: entry.role,
    parts: [{ text: entry.text }],
  }))
}

export async function runAiShoppingChat(
  container: MedusaContainer,
  input: {
    message: string
    history?: AiChatMessageHistory[]
  },
): Promise<AiChatResponse> {
  const [catalog, looks] = await Promise.all([
    loadCatalogSnapshot(container),
    loadPublishedLooks(container),
  ])
  const apiKey = process.env.GEMINI_API_KEY?.trim()

  if (!apiKey) {
    return buildSandboxChatResponse(input.message, catalog, looks)
  }

  try {
    const compactCatalog = catalog.map((p) => ({
      handle: p.handle,
      title: p.title,
      categories: p.categories,
      min_price_kes: p.min_price_kes,
      colors: p.colors,
      sizes: p.sizes,
    }))
    const compactLooks = looks.map((l) => ({
      handle: l.handle,
      title: l.title,
      bundle_price_kes: l.bundle_price_kes,
      product_handles: l.product_ids
        .map((id) => catalog.find((p) => p.id === id)?.handle)
        .filter((h): h is string => Boolean(h)),
    }))

    const systemInstruction = [
      "You are the Luxe & Lace Kenya lingerie & loungewear personal stylist.",
      "Store policies:",
      "- Discreet packaging: every parcel ships in plain, unbranded outer packaging with neutral sender details and no lingerie labels or imagery on the box.",
      "- Delivery & payment: Nairobi orders arrive same-day or next business day via doorstep rider or Pick-Up Mtaani (upcountry 1-3 business days); checkout accepts instant M-Pesa STK Push and Paystack cards.",
      "- Returns: unworn items with original tags and intact hygiene seal can be returned within 7 days of delivery.",
      "Rules:",
      "- Recommend ONLY products that exist in the provided CATALOG_JSON and LOOKS_JSON.",
      "- Quote KES prices strictly from CATALOG_JSON / LOOKS_JSON; never invent prices, discounts, or SKUs.",
      "- Keep replies warm, helpful, discreet-by-default, and concise (2-4 sentences).",
      "- Set suggested_action to 'open_order_details' (and leave items empty) when the user asks to fill order or delivery details.",
      "- You can help users pick multiple items with per-item color, size, quantity, add items to cart, or fill delivery details before handing off to checkout outside chat.",
      "- Return valid JSON ONLY with keys: reply (string), items (array of { handle, color?, size?, quantity? }, max 4), product_handles (string[], optional), suggested_action ('browse'|'add_to_cart'|'open_order_details'|'open_tryon'|'size_help'), quick_replies (string[], max 3).",
      `CATALOG_JSON: ${JSON.stringify(compactCatalog)}`,
      `LOOKS_JSON: ${JSON.stringify(compactLooks)}`,
    ].join("\n")

    const contents = buildGeminiContents(input.history ?? [], input.message)

    const chatModel =
      process.env.GEMINI_CHAT_MODEL?.trim() || "gemini-3.5-flash-lite"

    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(chatModel)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents,
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.4,
          },
        }),
      },
    )

    if (!resp.ok) {
      return buildSandboxChatResponse(input.message, catalog, looks)
    }

    const payload = (await resp.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> }
      }>
    }
    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text
    if (!rawText) {
      return buildSandboxChatResponse(input.message, catalog, looks)
    }

    const parsed = JSON.parse(rawText) as {
      reply?: string
      items?: GeminiStructuredPick[]
      product_handles?: string[]
      suggested_action?: AiChatResponse["suggested_action"]
      quick_replies?: string[]
    }

    const matchedProducts = applyGeminiStructuredPicks(
      parsed,
      input.message,
      catalog,
    )

    return {
      mode: "live_gemini",
      reply:
        typeof parsed.reply === "string" && parsed.reply.trim()
          ? parsed.reply.trim()
          : "Here are my recommendations from the Luxe & Lace collection.",
      products: matchedProducts,
      suggested_action: parsed.suggested_action ?? "browse",
      quick_replies: Array.isArray(parsed.quick_replies)
        ? parsed.quick_replies.slice(0, 3)
        : ["Fill order details", "Try on a piece"],
    }
  } catch {
    return buildSandboxChatResponse(input.message, catalog, looks)
  }
}
