import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { parseAdSpendCsv } from "../../../../modules/luxe-marketing/tracking"
import { addAdSpendEntriesWorkflow } from "../../../../workflows/luxe-marketing"

const AdSpendSchema = z.union([
  z.object({
    csv: z.string().min(1),
  }),
  z.object({
    campaign_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    source: z.string().trim().min(1).max(80),
    campaign: z.string().trim().min(1).max(160),
    spend_kes: z.number().min(0),
    notes: z.string().trim().max(240).nullable().optional(),
  }),
])

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const parsed = AdSpendSchema.safeParse(req.body)
  if (!parsed.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, parsed.error.message)
  }

  let entries
  try {
    entries =
      "csv" in parsed.data
        ? parseAdSpendCsv(parsed.data.csv)
        : [
            {
              campaign_date: parsed.data.campaign_date,
              source: parsed.data.source.toLowerCase(),
              campaign: parsed.data.campaign,
              spend_kes: Number(parsed.data.spend_kes.toFixed(2)),
              notes: parsed.data.notes ?? null,
            },
          ]
  } catch (error) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      error instanceof Error ? error.message : "Invalid ad spend payload.",
    )
  }

  if (!entries.length) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "At least one ad spend row is required.",
    )
  }

  const { result } = await addAdSpendEntriesWorkflow(req.scope).run({
    input: { entries },
  })

  res.status(201).json({ ad_spend_entries: result.entries })
}
