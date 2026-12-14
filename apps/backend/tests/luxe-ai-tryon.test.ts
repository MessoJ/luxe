import { afterEach, describe, expect, it, vi } from "vitest"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import type { MedusaContainer } from "@medusajs/framework/types"
import { runVirtualTryOn } from "../src/lib/luxe-ai-tryon"

function makeMockContainer(product?: {
  id: string
  title: string
  handle: string
  thumbnail?: string | null
}): MedusaContainer {
  const query = {
    graph: vi.fn(async () => ({
      data: product ? [product] : [],
    })),
  }
  return {
    resolve: (key: unknown) => {
      if (key === ContainerRegistrationKeys.QUERY) return query
      throw new Error(`Unexpected resolve key: ${String(key)}`)
    },
  } as unknown as MedusaContainer
}

describe("luxe-ai-tryon adapter", () => {
  const originalUrl = process.env.TRYON_IMAGE_API_URL
  const originalKey = process.env.TRYON_IMAGE_API_KEY
  const originalGeminiKey = process.env.GEMINI_API_KEY
  const originalGeminiModel = process.env.GEMINI_TRYON_MODEL

  afterEach(() => {
    vi.restoreAllMocks()
    if (originalUrl === undefined) delete process.env.TRYON_IMAGE_API_URL
    else process.env.TRYON_IMAGE_API_URL = originalUrl
    if (originalKey === undefined) delete process.env.TRYON_IMAGE_API_KEY
    else process.env.TRYON_IMAGE_API_KEY = originalKey
    if (originalGeminiKey === undefined) delete process.env.GEMINI_API_KEY
    else process.env.GEMINI_API_KEY = originalGeminiKey
    if (originalGeminiModel === undefined) delete process.env.GEMINI_TRYON_MODEL
    else process.env.GEMINI_TRYON_MODEL = originalGeminiModel
  })

  it("returns sandbox_preview with 0s retention when live provider and Gemini env are unset", async () => {
    delete process.env.TRYON_IMAGE_API_URL
    delete process.env.TRYON_IMAGE_API_KEY
    delete process.env.GEMINI_API_KEY

    const container = makeMockContainer({
      id: "prod_01",
      title: "Cloud Seamless Wireless Bra",
      handle: "cloud-seamless-wireless-bra",
      thumbnail: "https://cdn.example.test/bra.webp",
    })

    const res = await runVirtualTryOn(container, {
      productId: "prod_01",
      color: "Black",
      imageBuffer: Buffer.from("fake-image-bytes"),
      mimeType: "image/png",
    })

    expect(res.mode).toBe("sandbox")
    expect(res.status).toBe("sandbox_preview")
    expect(res.product_title).toBe("Cloud Seamless Wireless Bra")
    expect(res.color).toBe("Black")
    expect(res.preview_url).toBe("https://cdn.example.test/bra.webp")
    expect(res.retention_policy).toContain("0s retention")
  })

  it("calls live provider and returns preview_url when configured", async () => {
    process.env.TRYON_IMAGE_API_URL = "https://tryon-provider.example.test/generate"
    process.env.TRYON_IMAGE_API_KEY = "test-tryon-secret"

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({ preview_url: "https://tryon-provider.example.test/out/123.png" }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    )

    const container = makeMockContainer({
      id: "prod_01",
      title: "Cloud Seamless Wireless Bra",
      handle: "cloud-seamless-wireless-bra",
      thumbnail: "https://cdn.example.test/bra.webp",
    })

    const res = await runVirtualTryOn(container, {
      productId: "prod_01",
      color: "Cocoa",
      imageBuffer: Buffer.from("fake-image-bytes"),
      mimeType: "image/jpeg",
    })

    expect(res.mode).toBe("live_provider")
    expect(res.status).toBe("generated")
    expect(res.preview_url).toBe("https://tryon-provider.example.test/out/123.png")
    expect(res.retention_policy).toContain("0s retention")
  })

  it("converts live provider image_base64 response into a PNG data URL", async () => {
    process.env.TRYON_IMAGE_API_URL = "https://tryon-provider.example.test/generate"
    process.env.TRYON_IMAGE_API_KEY = "test-tryon-secret"

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ image_base64: "AAAA" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    )

    const container = makeMockContainer({
      id: "prod_01",
      title: "Second-Skin Seamless Panties",
      handle: "second-skin-seamless-panties",
      thumbnail: "https://cdn.example.test/panties.webp",
    })

    const res = await runVirtualTryOn(container, {
      productId: "prod_01",
      color: "Black",
      imageBuffer: Buffer.from("fake-image-bytes"),
      mimeType: "image/png",
    })

    expect(res.mode).toBe("live_provider")
    expect(res.status).toBe("generated")
    expect(res.preview_url).toBe("data:image/png;base64,AAAA")
  })

  it("uses Gemini image generation when GEMINI_API_KEY is set and returns generated preview", async () => {
    delete process.env.TRYON_IMAGE_API_URL
    delete process.env.TRYON_IMAGE_API_KEY
    process.env.GEMINI_API_KEY = "test-gemini-key"
    process.env.GEMINI_TRYON_MODEL = "gemini-2.5-flash-image"

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString()
      if (url.includes("generativelanguage.googleapis.com")) {
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      inlineData: {
                        mimeType: "image/png",
                        data: "R0VNSU5JX0lNQUdF",
                      },
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        )
      }
      return new Response(Buffer.from("garment-bytes"), {
        status: 200,
        headers: { "content-type": "image/webp" },
      })
    })

    const container = makeMockContainer({
      id: "prod_03",
      title: "Cloud Seamless Wireless Bra",
      handle: "cloud-seamless-wireless-bra",
      thumbnail: "https://cdn.example.test/bra.webp",
    })

    const res = await runVirtualTryOn(container, {
      productId: "prod_03",
      color: "Black",
      imageBuffer: Buffer.from("fake-image-bytes"),
      mimeType: "image/png",
    })

    expect(res.mode).toBe("live_provider")
    expect(res.status).toBe("generated")
    expect(res.preview_url).toBe("data:image/png;base64,R0VNSU5JX0lNQUdF")
    expect(res.retention_policy).toContain("0s retention")
  })

  it("falls back cleanly to sandbox_preview if Gemini image generation returns text-only or errors", async () => {
    delete process.env.TRYON_IMAGE_API_URL
    delete process.env.TRYON_IMAGE_API_KEY
    process.env.GEMINI_API_KEY = "test-gemini-key"

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: "Declined" }] } }],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    )

    const container = makeMockContainer({
      id: "prod_04",
      title: "Second-Skin Seamless Panties",
      handle: "second-skin-seamless-panties",
      thumbnail: "https://cdn.example.test/panties.webp",
    })

    const res = await runVirtualTryOn(container, {
      productId: "prod_04",
      color: "Cocoa",
      imageBuffer: Buffer.from("fake-image-bytes"),
      mimeType: "image/png",
    })

    expect(res.mode).toBe("sandbox")
    expect(res.status).toBe("sandbox_preview")
    expect(res.preview_url).toBe("https://cdn.example.test/panties.webp")
  })

  it("falls back cleanly to sandbox_preview if live provider fails or rejects", async () => {
    process.env.TRYON_IMAGE_API_URL = "https://tryon-provider.example.test/generate"
    process.env.TRYON_IMAGE_API_KEY = "test-tryon-secret"
    delete process.env.GEMINI_API_KEY

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("upstream unavailable", { status: 503 }),
    )

    const container = makeMockContainer({
      id: "prod_02",
      title: "Everyday Seamless Set",
      handle: "everyday-seamless-set",
      thumbnail: "https://cdn.example.test/set.webp",
    })

    const res = await runVirtualTryOn(container, {
      productId: "prod_02",
      color: "Espresso",
      imageBuffer: Buffer.from("fake-image-bytes"),
      mimeType: "image/webp",
    })

    expect(res.mode).toBe("sandbox")
    expect(res.status).toBe("sandbox_preview")
    expect(res.preview_url).toBe("https://cdn.example.test/set.webp")
  })
})
