import { beforeEach, describe, expect, it, vi } from "vitest"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import * as lookCollection from "../src/api/admin/looks/route"
import * as lookItemRoute from "../src/api/admin/looks/[id]/route"
import * as reviewCollection from "../src/api/admin/reviews/route"
import * as reviewItemRoute from "../src/api/admin/reviews/[id]/route"
import * as wishlistCollection from "../src/api/admin/wishlist-items/route"
import * as wishlistItemRoute from "../src/api/admin/wishlist-items/[id]/route"
import * as historyCollection from "../src/api/admin/search-history/route"
import * as historyItemRoute from "../src/api/admin/search-history/[id]/route"

const workflowMocks = vi.hoisted(() => ({
  entity: vi.fn(),
  createLook: vi.fn(),
  updateLook: vi.fn(),
  deleteLook: vi.fn(),
}))

vi.mock("../src/workflows/luxe-entity-mutations", () => ({
  luxeEntityMutationWorkflow: () => ({ run: workflowMocks.entity }),
}))

vi.mock("../src/workflows/luxe-look-mutations", () => ({
  createLookWithItemsWorkflow: () => ({ run: workflowMocks.createLook }),
  updateLookWithItemsWorkflow: () => ({ run: workflowMocks.updateLook }),
  deleteLookWithItemsWorkflow: () => ({ run: workflowMocks.deleteLook }),
}))

type ResponseRecorder = {
  statusCode: number
  body: unknown
  status(code: number): ResponseRecorder
  json(body: unknown): ResponseRecorder
}

function request(
  service: object,
  body: unknown = {},
  params: Record<string, string> = {},
): MedusaRequest {
  const req = Object.assign(Object.create(null), {
    body,
    params,
    scope: { resolve: () => service },
  })
  return req as MedusaRequest
}

function response(): ResponseRecorder & MedusaResponse {
  const res: ResponseRecorder = {
    statusCode: 200,
    body: undefined,
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }
  return res as ResponseRecorder & MedusaResponse
}

describe("custom module Admin API CRUD handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    workflowMocks.entity.mockImplementation(
      async ({ input }: { input: Record<string, unknown> }) => ({
        result: {
          id: input.id ?? `${input.entity}_1`,
          ...(input.data as Record<string, unknown> | undefined),
        },
      }),
    )
    workflowMocks.createLook.mockImplementation(
      async ({
        input,
      }: {
        input: {
          look: Record<string, unknown>
          items: Record<string, unknown>[]
        }
      }) => ({
        result: {
          look: { id: "look_1", ...input.look },
          items: input.items.map((item, index) => ({
            id: `piece_${index + 1}`,
            ...item,
          })),
        },
      }),
    )
    workflowMocks.updateLook.mockImplementation(
      async ({
        input,
      }: {
        input: { id: string; updates: Record<string, unknown> }
      }) => ({
        result: {
          look: { id: input.id, ...input.updates },
          items: [],
        },
      }),
    )
    workflowMocks.deleteLook.mockImplementation(
      async ({ input }: { input: { id: string } }) => ({
        result: { id: input.id },
      }),
    )
  })

  it("creates, reads, updates, and deletes Looks", async () => {
    const look = {
      id: "look_1",
      look_number: "Look 01",
      status: "draft",
      position: 1,
    }
    const service = {
      listLooks: vi.fn().mockResolvedValue([look]),
      listLookItems: vi.fn().mockResolvedValue([]),
      createLooks: vi.fn().mockResolvedValue(look),
      createLookItems: vi.fn().mockResolvedValue([{ id: "piece_1" }]),
      retrieveLook: vi.fn().mockResolvedValue(look),
      updateLooks: vi.fn().mockResolvedValue({ ...look, title: "Updated" }),
      deleteLookItems: vi.fn().mockResolvedValue(undefined),
      deleteLooks: vi.fn().mockResolvedValue(undefined),
    }

    const created = response()
    await lookCollection.POST(
      request(service, {
        look_number: "Look 01",
        title: "Test look",
        handle: "test-look",
        bundle_price_kes: 3000,
        items: [
          { product_id: "prod_1", label: "Bra", position: 1 },
          { product_id: "prod_2", label: "Brief", position: 2 },
        ],
      }),
      created,
    )
    expect(created.statusCode).toBe(201)
    expect(workflowMocks.createLook).toHaveBeenCalledOnce()
    expect(workflowMocks.createLook.mock.calls[0][0].input.items).toHaveLength(2)

    const read = response()
    await lookItemRoute.GET(request(service, {}, { id: "look_1" }), read)
    expect((read.body as { look: { id: string } }).look.id).toBe("look_1")

    const updated = response()
    await lookItemRoute.PATCH(
      request(service, { title: "Updated" }, { id: "look_1" }),
      updated,
    )
    expect(workflowMocks.updateLook).toHaveBeenCalledOnce()

    const deleted = response()
    await lookItemRoute.DELETE(request(service, {}, { id: "look_1" }), deleted)
    expect(workflowMocks.deleteLook).toHaveBeenCalledOnce()
  })

  it("creates, reads, moderates, and deletes Reviews", async () => {
    const review = { id: "review_1", status: "pending" }
    const service = {
      listReviews: vi.fn().mockResolvedValue([review]),
      createReviews: vi.fn().mockResolvedValue(review),
      retrieveReview: vi.fn().mockResolvedValue(review),
      updateReviews: vi.fn().mockResolvedValue({ ...review, status: "approved" }),
      deleteReviews: vi.fn().mockResolvedValue(undefined),
    }

    const created = response()
    await reviewCollection.POST(
      request(service, {
        order_id: "order_1",
        product_id: "prod_1",
        customer_id: "cus_1",
        rating: 5,
      }),
      created,
    )
    expect(created.statusCode).toBe(201)
    expect(workflowMocks.entity.mock.calls[0][0].input).toEqual(
      expect.objectContaining({
        entity: "reviews",
        action: "create",
        data: expect.objectContaining({
          verified_purchase: false,
          status: "pending",
        }),
      }),
    )

    const read = response()
    await reviewItemRoute.GET(request(service, {}, { id: "review_1" }), read)
    expect((read.body as { review: { id: string } }).review.id).toBe("review_1")

    const updated = response()
    await reviewItemRoute.PATCH(
      request(service, { status: "approved" }, { id: "review_1" }),
      updated,
    )
    expect(workflowMocks.entity).toHaveBeenCalledWith(
      expect.objectContaining({
        input: expect.objectContaining({
          entity: "reviews",
          action: "update",
        }),
      }),
    )

    const deleted = response()
    await reviewItemRoute.DELETE(request(service, {}, { id: "review_1" }), deleted)
    expect(workflowMocks.entity).toHaveBeenCalledWith(
      expect.objectContaining({
        input: { entity: "reviews", action: "delete", id: "review_1" },
      }),
    )
  })

  it("creates, reads, updates, and deletes Wishlist items", async () => {
    const item = { id: "wishlist_1", customer_id: "cus_1", product_id: "prod_1" }
    const service = {
      listWishlistItems: vi.fn().mockResolvedValue([item]),
      createWishlistItems: vi.fn().mockResolvedValue(item),
      retrieveWishlistItem: vi.fn().mockResolvedValue(item),
      updateWishlistItems: vi.fn().mockResolvedValue(item),
      deleteWishlistItems: vi.fn().mockResolvedValue(undefined),
    }

    const created = response()
    await wishlistCollection.POST(
      request(service, {
        customer_id: "cus_1",
        product_id: "prod_1",
      }),
      created,
    )
    expect(created.statusCode).toBe(201)
    expect(workflowMocks.entity.mock.calls[0][0].input).toEqual(
      expect.objectContaining({ entity: "wishlist", action: "create" }),
    )

    const read = response()
    await wishlistItemRoute.GET(
      request(service, {}, { id: "wishlist_1" }),
      read,
    )
    expect((read.body as { item: { id: string } }).item.id).toBe("wishlist_1")

    const updated = response()
    await wishlistItemRoute.PATCH(
      request(service, { variant_id: "variant_1" }, { id: "wishlist_1" }),
      updated,
    )
    expect(workflowMocks.entity).toHaveBeenCalledWith(
      expect.objectContaining({
        input: expect.objectContaining({
          entity: "wishlist",
          action: "update",
        }),
      }),
    )

    const deleted = response()
    await wishlistItemRoute.DELETE(
      request(service, {}, { id: "wishlist_1" }),
      deleted,
    )
    expect(workflowMocks.entity).toHaveBeenCalledWith(
      expect.objectContaining({
        input: { entity: "wishlist", action: "delete", id: "wishlist_1" },
      }),
    )
  })

  it("creates, reads, updates, and deletes Search History entries", async () => {
    const entry = {
      id: "history_1",
      customer_id: "cus_1",
      session_id: null,
      query: "bras",
      normalized_query: "bras",
    }
    const service = {
      listSearchHistoryEntries: vi.fn().mockResolvedValue([entry]),
      createSearchHistoryEntries: vi.fn().mockResolvedValue(entry),
      retrieveSearchHistoryEntry: vi.fn().mockResolvedValue(entry),
      updateSearchHistoryEntries: vi.fn().mockResolvedValue(entry),
      deleteSearchHistoryEntries: vi.fn().mockResolvedValue(undefined),
    }

    const created = response()
    await historyCollection.POST(
      request(service, { customer_id: "cus_1", query: "Bras" }),
      created,
    )
    expect(created.statusCode).toBe(201)
    expect(workflowMocks.entity.mock.calls[0][0].input).toEqual(
      expect.objectContaining({
        entity: "search-history",
        action: "create",
        data: expect.objectContaining({ normalized_query: "bras" }),
      }),
    )

    const read = response()
    await historyItemRoute.GET(
      request(service, {}, { id: "history_1" }),
      read,
    )
    expect((read.body as { entry: { id: string } }).entry.id).toBe("history_1")

    const updated = response()
    await historyItemRoute.PATCH(
      request(service, { query: "Briefs" }, { id: "history_1" }),
      updated,
    )
    expect(workflowMocks.entity).toHaveBeenCalledWith(
      expect.objectContaining({
        input: expect.objectContaining({
          entity: "search-history",
          action: "update",
          data: expect.objectContaining({ normalized_query: "briefs" }),
        }),
      }),
    )

    const deleted = response()
    await historyItemRoute.DELETE(
      request(service, {}, { id: "history_1" }),
      deleted,
    )
    expect(workflowMocks.entity).toHaveBeenCalledWith(
      expect.objectContaining({
        input: {
          entity: "search-history",
          action: "delete",
          id: "history_1",
        },
      }),
    )
  })
})
