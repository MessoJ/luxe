import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { LUXE_CUSTOMER_DATA_REQUESTS_MODULE } from "../../../modules/luxe-customer-data-requests/constants";
import type LuxeCustomerDataRequestsService from "../../../modules/luxe-customer-data-requests/service";

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const service = req.scope.resolve<LuxeCustomerDataRequestsService>(
    LUXE_CUSTOMER_DATA_REQUESTS_MODULE,
  );
  const rawLimit = Number(req.query.limit ?? 50);
  const rawOffset = Number(req.query.offset ?? 0);
  const limit = Number.isFinite(rawLimit)
    ? Math.min(Math.max(Math.trunc(rawLimit), 1), 100)
    : 50;
  const offset = Number.isFinite(rawOffset)
    ? Math.max(Math.trunc(rawOffset), 0)
    : 0;
  const [requests, count] = await service.listAndCountCustomerDataRequests(
    {},
    { take: limit, skip: offset, order: { created_at: "DESC" } },
  );
  res.json({
    requests,
    count,
    limit,
    offset,
  });
}
