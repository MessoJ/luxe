import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { getStoreImageUrl } from "../src/lib/util/get-store-image-url.ts"

describe("store image URL resolution", () => {
  it("uses the configured backend origin for local static media", () => {
    const previousBackendUrl = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL
    process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL =
      "http://192.168.18.9:9002"

    try {
      assert.equal(
        getStoreImageUrl(
          "http://localhost:9000/static/product-image.webp?width=800",
        ),
        "http://192.168.18.9:9002/static/product-image.webp?width=800",
      )
    } finally {
      if (previousBackendUrl === undefined) {
        delete process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL
      } else {
        process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL = previousBackendUrl
      }
    }
  })

  it("preserves remote media origins", () => {
    const previousBackendUrl = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL
    process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL =
      "http://192.168.18.9:9002"

    try {
      assert.equal(
        getStoreImageUrl("https://cdn.example.test/product-image.webp"),
        "https://cdn.example.test/product-image.webp",
      )
    } finally {
      if (previousBackendUrl === undefined) {
        delete process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL
      } else {
        process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL = previousBackendUrl
      }
    }
  })
})
