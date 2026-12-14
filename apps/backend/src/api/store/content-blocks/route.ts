import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { LUXE_CONTENT_BLOCKS_MODULE } from "../../../modules/luxe-content-blocks/constants"
import {
  isWithinActiveWindow,
  sortContentBlocks,
} from "../../../modules/luxe-content-blocks/schedule"
import type LuxeContentBlocksService from "../../../modules/luxe-content-blocks/service"

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const service = req.scope.resolve<LuxeContentBlocksService>(
    LUXE_CONTENT_BLOCKS_MODULE,
  )
  const slot =
    typeof req.query.slot === "string" && req.query.slot.length > 0
      ? req.query.slot
      : undefined
  const now = new Date()

  const [blocks, schedules] = await Promise.all([
    service.listContentBlocks(slot ? { slot } : {}),
    service.listSaleSchedules({}),
  ])

  const activeBlocks = sortContentBlocks(
    blocks.filter((block) => isWithinActiveWindow(block, "published", now)),
  )
  const activeSales = schedules.filter((schedule) =>
    isWithinActiveWindow(schedule, "active", now),
  )

  res.setHeader("Cache-Control", "no-store")
  res.json({
    content_blocks: activeBlocks,
    sale_schedules: activeSales,
  })
}
