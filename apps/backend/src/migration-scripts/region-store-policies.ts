import { MedusaContainer } from "@medusajs/framework";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";

export default async function regionStorePolicies({
  container,
}: {
  container: MedusaContainer;
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  logger.info(
    "Store policies are not seeded; publish only owner-confirmed values from region metadata.",
  );
}
