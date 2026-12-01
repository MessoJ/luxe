import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"
import { after, before, describe, it } from "node:test"

type MeilisearchResponse = {
  taskUid?: number
  status?: string
  estimatedTotalHits?: number
  facetDistribution?: Record<string, Record<string, number>>
  hits?: { id: string }[]
}

const host = process.env.MEILISEARCH_HOST
const apiKey = process.env.MEILISEARCH_API_KEY

if (!host || !apiKey) {
  throw new Error(
    "MEILISEARCH_HOST and MEILISEARCH_API_KEY are required for facet integration tests."
  )
}

const indexUid = `luxe-test-${randomUUID().replaceAll("-", "")}`
let indexCreated = false

async function request(path: string, init?: RequestInit) {
  const response = await fetch(new URL(path, host), {
    ...init,
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
      ...init?.headers,
    },
  })

  if (!response.ok) {
    throw new Error(
      `Meilisearch ${init?.method ?? "GET"} ${path} failed with ${response.status}: ${await response.text()}`
    )
  }

  return (await response.json()) as MeilisearchResponse
}

async function waitForTask(taskUid: number | undefined) {
  if (taskUid === undefined) {
    throw new Error("Meilisearch did not return a task UID.")
  }

  const deadline = Date.now() + 30_000

  while (Date.now() < deadline) {
    const task = await request(`/tasks/${taskUid}`)
    if (task.status === "succeeded") {
      return
    }
    if (task.status === "failed" || task.status === "canceled") {
      throw new Error(`Meilisearch task ${taskUid} ended with ${task.status}.`)
    }
    await new Promise((resolve) => setTimeout(resolve, 100))
  }

  throw new Error(`Meilisearch task ${taskUid} did not finish in time.`)
}

describe("live Meilisearch product facets", () => {
  before(async () => {
    const indexTask = await request("/indexes", {
      method: "POST",
      body: JSON.stringify({ uid: indexUid, primaryKey: "id" }),
    })
    indexCreated = true
    await waitForTask(indexTask.taskUid)

    const settingsTask = await request(`/indexes/${indexUid}/settings`, {
      method: "PATCH",
      body: JSON.stringify({
        filterableAttributes: [
          "category",
          "option_values",
          "size_values",
          "color_values",
          "on_sale_kes",
          "min_price_kes",
        ],
      }),
    })
    await waitForTask(settingsTask.taskUid)

    const documentsTask = await request(`/indexes/${indexUid}/documents`, {
      method: "POST",
      body: JSON.stringify([
        {
          id: "bra-34c",
          category: ["Bras"],
          option_values: ["Band:34", "Cup:C", "Color:Black"],
          size_values: ["34C"],
          color_values: ["Black"],
          on_sale_kes: true,
          min_price_kes: 2200,
        },
        {
          id: "bra-34d",
          category: ["Bras"],
          option_values: ["Band:34", "Cup:D", "Color:Black"],
          size_values: ["34D"],
          color_values: ["Black"],
          on_sale_kes: false,
          min_price_kes: 1800,
        },
        {
          id: "bra-36c",
          category: ["Bras"],
          option_values: ["Band:36", "Cup:C", "Color:Black"],
          size_values: ["36C"],
          color_values: ["Black"],
          on_sale_kes: true,
          min_price_kes: 2400,
        },
        {
          id: "brief-medium",
          category: ["Panties"],
          option_values: ["Size:M", "Color:Black"],
          size_values: ["M"],
          color_values: ["Black"],
          on_sale_kes: true,
          min_price_kes: 650,
        },
      ]),
    })
    await waitForTask(documentsTask.taskUid)
  })

  after(async () => {
    if (!indexCreated) {
      return
    }

    const task = await request(`/indexes/${indexUid}`, { method: "DELETE" })
    await waitForTask(task.taskUid)
  })

  it("returns grouped option facets filtered by category and selected band", async () => {
    const result = await request(`/indexes/${indexUid}/search`, {
      method: "POST",
      body: JSON.stringify({
        q: "",
        facets: ["category", "option_values", "on_sale_kes"],
        filter: ['category = "Bras"', 'option_values = "Band:34"'],
      }),
    })

    assert.equal(result.estimatedTotalHits, 2)
    assert.deepEqual(result.facetDistribution?.category, { Bras: 2 })
    assert.deepEqual(result.facetDistribution?.option_values, {
      "Band:34": 2,
      "Color:Black": 2,
      "Cup:C": 1,
      "Cup:D": 1,
    })
    assert.deepEqual(result.facetDistribution?.on_sale_kes, {
      false: 1,
      true: 1,
    })
  })

  it("combines sale and numeric price filters to isolate a product", async () => {
    const result = await request(`/indexes/${indexUid}/search`, {
      method: "POST",
      body: JSON.stringify({
        q: "",
        facets: ["category", "option_values", "on_sale_kes"],
        filter: [
          'category = "Bras"',
          'option_values = "Band:34"',
          "on_sale_kes = true",
          "min_price_kes >= 2000",
        ],
      }),
    })

    assert.equal(result.estimatedTotalHits, 1)
    assert.deepEqual(
      result.hits?.map((hit) => hit.id),
      ["bra-34c"]
    )
  })

  it("matches an actual bra size and color combination", async () => {
    const result = await request(`/indexes/${indexUid}/search`, {
      method: "POST",
      body: JSON.stringify({
        q: "",
        facets: ["category", "size_values", "color_values"],
        filter: [
          'size_values = "34C"',
          'color_values = "Black"',
        ],
      }),
    })

    assert.equal(result.estimatedTotalHits, 1)
    assert.deepEqual(result.hits?.map((hit) => hit.id), ["bra-34c"])
  })
})
