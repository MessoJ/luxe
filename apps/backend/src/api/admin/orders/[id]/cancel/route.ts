import {
  remoteQueryObjectFromString,
  ContainerRegistrationKeys,
} from "@medusajs/framework/utils";
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { cancelOrderWithRefundWorkflow } from "../../../../../workflows/cancel-order-with-refund";
import { getAuthContext } from "../../../../../lib/customer-identity";

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  await cancelOrderWithRefundWorkflow(req.scope).run({
    input: {
      order_id: req.params.id,
      canceled_by: getAuthContext(req)?.actor_id,
    },
  });

  const remoteQuery = req.scope.resolve(ContainerRegistrationKeys.REMOTE_QUERY);
  const queryObject = remoteQueryObjectFromString({
    entryPoint: "order",
    variables: { id: req.params.id },
    fields: req.queryConfig.fields,
  });
  const [order] = await remoteQuery(queryObject);
  res.status(200).json({ order });
}
