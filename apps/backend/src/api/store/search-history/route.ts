import { MedusaError } from "@medusajs/framework/utils"
import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { searchHistoryInputSchema } from "../../../modules/luxe-search-history/validation"
import {
  normalizeSearchQuery,
  SEARCH_HISTORY_LIMIT,
} from "../../../modules/luxe-search-history/policy"
import { requireCustomerId } from "../../../lib/customer-identity"
import {
  luxeSearchHistoryMutationWorkflow,
} from "../../../workflows/luxe-search-history-mutations"

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const identity = { customer_id: requireCustomerId(req) }
  const { result: entries } = await luxeSearchHistoryMutationWorkflow(
    req.scope,
  ).run({
    input: { action: "prune", identity, now: Date.now() },
  })
  if (!("entries" in entries)) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Search history cleanup returned an invalid result.",
    )
  }
  const ordered = entries.entries
    .sort(
      (left, right) =>
        Date.parse(String(right.created_at)) -
        Date.parse(String(left.created_at)),
    )
    .slice(0, SEARCH_HISTORY_LIMIT)

  res.json({
    entries: ordered.map(({ id, query, created_at }) => ({
      id,
      query,
      created_at,
    })),
  })
}

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const parsed = searchHistoryInputSchema.safeParse(req.body)
  if (!parsed.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, parsed.error.message)
  }
  const identity = { customer_id: requireCustomerId(req) }
  const { result: entry } = await luxeSearchHistoryMutationWorkflow(
    req.scope,
  ).run({
    input: {
      action: "record",
      identity,
      query: parsed.data.query,
      normalizedQuery: normalizeSearchQuery(parsed.data.query),
      now: Date.now(),
    },
  })
  if (!("entry" in entry)) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Search history recording returned an invalid result.",
    )
  }

  res.status(201).json({
    entry: {
      id: entry.entry.id,
      query: entry.entry.query,
      created_at: entry.entry.created_at,
    },
  })
}

export async function DELETE(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const identity = { customer_id: requireCustomerId(req) }
  const { result: deleted } = await luxeSearchHistoryMutationWorkflow(
    req.scope,
  ).run({
    input: { action: "delete-all", identity },
  })
  if (!("deleted" in deleted)) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Search history deletion returned an invalid result.",
    )
  }
  res.status(200).json({ deleted: deleted.deleted })
}
