import { MedusaContainer } from "@medusajs/framework";
import {
  ContainerRegistrationKeys,
  MedusaError,
  ProductStatus,
} from "@medusajs/framework/utils";
import {
  createProductOptionsWorkflow,
  createTaxRegionsWorkflow,
  updateProductsWorkflow,
  updateRegionsWorkflow,
  updateStoresWorkflow,
} from "@medusajs/medusa/core-flows";

const LEGACY_EUROPE_COUNTRIES = ["de", "dk", "es", "fr", "gb", "it", "se"];
const LEGACY_DEMO_PRODUCTS = {
  "t-shirt": "Medusa T-Shirt",
  sweatshirt: "Medusa Sweatshirt",
  sweatpants: "Medusa Sweatpants",
  shorts: "Medusa Shorts",
};
const BASE_PRODUCT_OPTIONS = [
  { title: "Apparel Size", values: ["XS", "S", "M", "L", "XL", "XXL"] },
  { title: "Band", values: ["30", "32", "34", "36", "38", "40", "42", "44"] },
  { title: "Cup", values: ["A", "B", "C", "D", "E", "F", "G"] },
];

export default async function luxeKenyaFoundations({
  container,
}: {
  container: MedusaContainer;
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data: regions } = await query.graph({
    entity: "region",
    fields: ["id", "name", "currency_code", "countries.iso_2", "metadata"],
  });

  const legacyRegions = regions.filter((region) => {
    const countries = (region.countries ?? [])
      .flatMap((country) => (country?.iso_2 ? [country.iso_2] : []))
      .sort();
    return (
      region.name === "Europe" &&
      region.currency_code === "eur" &&
      countries.join(",") === LEGACY_EUROPE_COUNTRIES.join(",")
    );
  });
  if (legacyRegions.length > 1) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Multiple unchanged Europe scaffold regions were found; resolve them manually before migration.",
    );
  }

  const legacyRegion = legacyRegions[0];
  if (legacyRegion) {
    const metadata = { ...(legacyRegion.metadata ?? {}) };
    if (
      metadata.store_policies_confirmed !== true &&
      metadata.store_policies_confirmed !== "true"
    ) {
      metadata.store_policies_confirmed = false;
    }

    await updateRegionsWorkflow(container).run({
      input: {
        selector: { id: legacyRegion.id },
        update: {
          name: "Kenya",
          currency_code: "kes",
          countries: ["ke"],
          payment_providers: [],
          metadata,
        },
      },
    });
    logger.info("Updated the unchanged Europe scaffold region to Kenya/KES.");
  } else if (!regions.some((region) => region.name === "Kenya")) {
    logger.warn(
      "No unchanged Europe scaffold region was found; existing regions were preserved.",
    );
  }

  const { data: stores } = await query.graph({
    entity: "store",
    fields: ["id", "name", "supported_currencies.currency_code"],
  });
  const scaffoldStore = stores.find((store) => {
    const currencies = (store.supported_currencies ?? [])
      .flatMap((currency) =>
        currency?.currency_code ? [currency.currency_code] : [],
      )
      .sort();
    return (
      store.name === "Default Store" && currencies.join(",") === "eur,usd"
    );
  });
  if (scaffoldStore) {
    await updateStoresWorkflow(container).run({
      input: {
        selector: { id: scaffoldStore.id },
        update: {
          name: "Luxe & Lace",
          supported_currencies: [
            { currency_code: "kes", is_default: true },
          ],
        },
      },
    });
    logger.info("Updated the unchanged scaffold store currencies to KES.");
  }

  const { data: taxRegions } = await query.graph({
    entity: "tax_region",
    fields: ["id", "country_code"],
  });
  if (!taxRegions.some((taxRegion) => taxRegion.country_code === "ke")) {
    await createTaxRegionsWorkflow(container).run({
      input: [{ country_code: "ke", provider_id: "tp_system" }],
    });
  }

  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "title", "status"],
    filters: { handle: Object.keys(LEGACY_DEMO_PRODUCTS) },
  });
  const unchangedDemoProducts = products.filter(
    (product) =>
      LEGACY_DEMO_PRODUCTS[product.handle as keyof typeof LEGACY_DEMO_PRODUCTS] ===
        product.title && product.status === ProductStatus.PUBLISHED,
  );
  if (unchangedDemoProducts.length) {
    await updateProductsWorkflow(container).run({
      input: {
        products: unchangedDemoProducts.map(({ id }) => ({
          id,
          status: ProductStatus.DRAFT,
        })),
      },
    });
    logger.info(
      `Drafted ${unchangedDemoProducts.length} unchanged Medusa starter products.`,
    );
  }

  const { data: productOptions } = await query.graph({
    entity: "product_option",
    fields: ["id", "title", "values.value"],
    filters: { is_exclusive: false },
  });
  const missingOptions = BASE_PRODUCT_OPTIONS.filter(
    (option) => !productOptions.some((existing) => existing.title === option.title),
  );
  if (missingOptions.length) {
    await createProductOptionsWorkflow(container).run({
      input: { product_options: missingOptions },
    });
  }

  logger.info(
    "Preserved existing fulfillment records; Kenya shipping and stock location details remain unconfigured pending owner data.",
  );
}
