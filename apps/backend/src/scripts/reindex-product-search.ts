import type { ExecArgs } from "@medusajs/framework/types";
import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils";

export default async function reindexProductSearch({
  container,
}: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const search = container.resolve(Modules.SEARCH);

  await search.reindex({ index: "product", strategy: "swap" });
  logger.info('Rebuilt the "product" search index.');
}
