import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { LUXE_BRA_SIZE_GUIDE } from "../../../data/luxe-bra-size-guide"

export async function GET(
  _req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  res.status(200).json({ guide: LUXE_BRA_SIZE_GUIDE })
}
