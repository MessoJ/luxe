import type {
  SubscriberArgs,
  SubscriberConfig,
} from "@medusajs/framework"
import { luxeSearchHistoryMutationWorkflow } from "../workflows/luxe-search-history-mutations"

export default async function deleteCustomerSearchHistory({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  await luxeSearchHistoryMutationWorkflow(container).run({
    input: {
      action: "delete-all",
      identity: { customer_id: data.id },
    },
  })
}

export const config: SubscriberConfig = {
  event: "customer.deleted",
}
