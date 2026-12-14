import { describe, expect, it } from "vitest"
import {
  applyGeminiStructuredPicks,
  buildGeminiContents,
  buildSandboxChatResponse,
  extractRequestedPreferences,
  splitShoppingClauses,
  type AiRecommendedLook,
  type AiRecommendedProduct,
} from "../src/lib/luxe-ai-chat"

const CATALOG: AiRecommendedProduct[] = [
  {
    id: "prod_bra",
    title: "Cloud Seamless Wireless Bra",
    handle: "cloud-seamless-wireless-bra",
    thumbnail: "/bra.webp",
    description: "Soft matte wireless seamless bra.",
    categories: ["Bras"],
    min_price_kes: 2200,
    colors: ["Black", "Cocoa", "Dusty Rose"],
    sizes: ["32 / B", "34 / B", "36 / C"],
    variants: [
      { id: "var_bra_black_34b", title: "Black / 34 / B", price_kes: 2200, color: "Black", size: "34 / B", in_stock: true },
      { id: "var_bra_cocoa_34b", title: "Cocoa / 34 / B", price_kes: 2200, color: "Cocoa", size: "34 / B", in_stock: true },
      { id: "var_bra_rose_36c", title: "Dusty Rose / 36 / C", price_kes: 2200, color: "Dusty Rose", size: "36 / C", in_stock: false },
    ],
    suggested_color: "Black",
    suggested_size: "34 / B",
    suggested_quantity: 1,
  },
  {
    id: "prod_panties",
    title: "Second-Skin Seamless Panties",
    handle: "second-skin-seamless-panties",
    thumbnail: "/panties.webp",
    description: "Smooth breathable seamless bikini brief.",
    categories: ["Panties"],
    min_price_kes: 750,
    colors: ["Black", "Cocoa", "Ivory"],
    sizes: ["S", "M", "L"],
    variants: [
      { id: "var_panty_black_m", title: "Black / M", price_kes: 750, color: "Black", size: "M", in_stock: true },
      { id: "var_panty_cocoa_m", title: "Cocoa / M", price_kes: 750, color: "Cocoa", size: "M", in_stock: true },
      { id: "var_panty_ivory_l", title: "Ivory / L", price_kes: 750, color: "Ivory", size: "L", in_stock: true },
    ],
    suggested_color: "Black",
    suggested_size: "M",
    suggested_quantity: 1,
  },
  {
    id: "prod_pajama",
    title: "Silk-Touch Satin Pajama Set",
    handle: "silk-touch-satin-pajama-set",
    thumbnail: "/pajama.webp",
    description: "Relaxed two-piece satin sleepwear set.",
    categories: ["Sleepwear"],
    min_price_kes: 3800,
    colors: ["Champagne", "Espresso"],
    sizes: ["S", "M", "L"],
    variants: [
      { id: "var_pajama_champagne_s", title: "Champagne / S", price_kes: 3800, color: "Champagne", size: "S", in_stock: true },
      { id: "var_pajama_espresso_m", title: "Espresso / M", price_kes: 3800, color: "Espresso", size: "M", in_stock: true },
    ],
    suggested_color: "Champagne",
    suggested_size: "S",
    suggested_quantity: 1,
  },
]

const LOOKS: AiRecommendedLook[] = [
  {
    id: "look_01",
    title: "Everyday Seamless Set",
    handle: "look-01",
    bundle_price_kes: 2550,
    product_ids: ["prod_bra", "prod_panties"],
  },
]

describe("luxe-ai-chat conversational engine", () => {
  it("splits multi-item requests into independent shopping clauses", () => {
    const clauses = splitShoppingClauses(
      "I want 1 black seamless bra and 2 cocoa seamless panties in M",
    )
    expect(clauses).toEqual([
      "I want 1 black seamless bra",
      "2 cocoa seamless panties in M",
    ])
  })

  it("extracts word & digit quantities, compact bra sizes, and never confuses band/KES numbers for qty", () => {
    const braPrefs = extractRequestedPreferences(
      "Show me seamless bra 34B under KES 3000",
      CATALOG[0],
    )
    expect(braPrefs.size).toBe("34 / B")
    expect(braPrefs.quantity).toBe(1)

    const twoPanties = extractRequestedPreferences(
      "Add two ivory panties in L",
      CATALOG[1],
    )
    expect(twoPanties.color).toBe("Ivory")
    expect(twoPanties.size).toBe("L")
    expect(twoPanties.quantity).toBe(2)
  })

  it("matches multiple distinct products with per-clause colour, size, and quantity", () => {
    const res = buildSandboxChatResponse(
      "I want 1 black seamless bra in 34B and 2 cocoa seamless panties in M",
      CATALOG,
      LOOKS,
    )

    expect(res.products).toHaveLength(2)
    expect(res.products[0].handle).toBe("cloud-seamless-wireless-bra")
    expect(res.products[0].suggested_color).toBe("Black")
    expect(res.products[0].suggested_size).toBe("34 / B")
    expect(res.products[0].suggested_quantity).toBe(1)

    expect(res.products[1].handle).toBe("second-skin-seamless-panties")
    expect(res.products[1].suggested_color).toBe("Cocoa")
    expect(res.products[1].suggested_size).toBe("M")
    expect(res.products[1].suggested_quantity).toBe(2)
  })

  it("filters candidates cleanly by KES budget", () => {
    const res = buildSandboxChatResponse("Show me panties under KES 1000", CATALOG, LOOKS)
    expect(res.products.every((p) => (p.min_price_kes ?? 0) <= 1000)).toBe(true)
    expect(res.products[0].handle).toBe("second-skin-seamless-panties")
  })

  it("matches curated looks and resolves their products from catalog", () => {
    const res = buildSandboxChatResponse("Show me the Everyday Seamless Set look", CATALOG, LOOKS)
    expect(res.reply).toContain("Everyday Seamless Set")
    expect(res.reply).toContain("2,550")
    expect(res.products.map((p) => p.id)).toEqual(["prod_bra", "prod_panties"])
  })

  it("answers discreet packaging, delivery, and M-Pesa FAQ prompts directly", () => {
    const discreet = buildSandboxChatResponse("Need discreet parcel info", CATALOG, LOOKS)
    expect(discreet.products).toEqual([])
    expect(discreet.reply.toLowerCase()).toContain("plain, unbranded")

    const mpesa = buildSandboxChatResponse("How do I pay with M-Pesa?", CATALOG, LOOKS)
    expect(mpesa.products).toEqual([])
    expect(mpesa.reply).toContain("M-Pesa STK Push")
  })

  it("validates Gemini structured items against live catalog and drops hallucinated handles", () => {
    const picked = applyGeminiStructuredPicks(
      {
        items: [
          {
            handle: "second-skin-seamless-panties",
            color: "Cocoa",
            size: "M",
            quantity: 3,
          },
          {
            handle: "nonexistent-fake-item",
            color: "Gold",
            size: "XL",
            quantity: 5,
          },
        ],
      },
      "3 cocoa seamless panties in M",
      CATALOG,
    )

    expect(picked).toHaveLength(1)
    expect(picked[0].handle).toBe("second-skin-seamless-panties")
    expect(picked[0].suggested_color).toBe("Cocoa")
    expect(picked[0].suggested_size).toBe("M")
    expect(picked[0].suggested_quantity).toBe(3)
  })

  it("drops leading assistant turns and alternates roles for Gemini contents", () => {
    const contents = buildGeminiContents(
      [
        { role: "assistant", content: "Welcome!" },
        { role: "user", content: "Show bras" },
        { role: "user", content: "Prefer black" },
        { role: "assistant", content: "Here is Cloud Bra." },
      ],
      "hello",
    )

    expect(contents[0].role).toBe("user")
    expect(contents[0].parts[0].text).toBe("Show bras\nPrefer black")
    expect(contents[1]).toEqual({
      role: "model",
      parts: [{ text: "Here is Cloud Bra." }],
    })
    expect(contents[2]).toEqual({
      role: "user",
      parts: [{ text: "hello" }],
    })
  })

  it("responds naturally to plain greetings without dumping unrelated products", () => {
    const res = buildSandboxChatResponse("hello", CATALOG, LOOKS)
    expect(res.products).toEqual([])
    expect(res.reply.toLowerCase()).toContain("hello")
  })
})
