import { MedusaContainer } from "@medusajs/framework";
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils";
import {
  createApiKeysWorkflow,
  createProductOptionsWorkflow,
  createRegionsWorkflow,
  createSalesChannelsWorkflow,
  createStoresWorkflow,
  createTaxRegionsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  updateStoresWorkflow,
} from "@medusajs/medusa/core-flows";

const BASE_PRODUCT_OPTIONS = [
  { title: "Apparel Size", values: ["XS", "S", "M", "L", "XL", "XXL"] },
  { title: "Band", values: ["30", "32", "34", "36", "38", "40", "42", "44"] },
  { title: "Cup", values: ["A", "B", "C", "D", "E", "F", "G"] },
];

export default async function initial_data_seed({
  container,
}: {
  container: MedusaContainer;
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);

  const { data: salesChannels } = await query.graph({
    entity: "sales_channel",
    fields: ["id", "name"],
  });
  let salesChannelId = salesChannels.find(
    (channel) => channel.name === "Default Sales Channel",
  )?.id;
  if (!salesChannelId) {
    const { result } = await createSalesChannelsWorkflow(container).run({
      input: {
        salesChannelsData: [
          {
            name: "Default Sales Channel",
            description: "Created by Medusa",
          },
        ],
      },
    });
    salesChannelId = result[0]?.id;
  }
  if (!salesChannelId) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "The default sales channel could not be created.",
    );
  }

  const { data: stores } = await query.graph({
    entity: "store",
    fields: ["id", "name", "supported_currencies.currency_code"],
  });
  const store = stores[0];
  let storeId = store?.id;
  if (!store) {
    const { result } = await createStoresWorkflow(container).run({
      input: {
        stores: [
          {
            name: "Luxe & Lace",
            supported_currencies: [
              { currency_code: "kes", is_default: true },
            ],
              default_sales_channel_id: salesChannelId,
          },
        ],
      },
    });
    storeId = result[0]?.id;
  } else if (
    ["Default Store", "Luxe & Lace"].includes(store.name) &&
    (store.supported_currencies ?? [])
      .flatMap((currency) =>
        currency?.currency_code ? [currency.currency_code] : [],
      )
      .join(",") !== "kes"
  ) {
    await updateStoresWorkflow(container).run({
      input: {
        selector: { id: store.id },
        update: {
          name: "Luxe & Lace",
          supported_currencies: [
            { currency_code: "kes", is_default: true },
          ],
        },
      },
    });
  }
  if (!storeId) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "The store could not be created.",
    );
  }

  const { data: apiKeys } = await query.graph({
    entity: "api_key",
    fields: ["id", "title", "type", "sales_channels.id"],
    filters: { type: "publishable" },
  });
  const existingApiKey = apiKeys.find(
    (apiKey) => apiKey.title === "Default Publishable API Key",
  );
  let publishableApiKeyId = existingApiKey?.id;
  const isLinked = existingApiKey?.sales_channels?.some(
    (channel) => channel?.id === salesChannelId,
  );
  if (!publishableApiKeyId) {
    const { result } = await createApiKeysWorkflow(container).run({
      input: {
        api_keys: [
          {
            title: "Default Publishable API Key",
            type: "publishable",
            created_by: "",
          },
        ],
      },
    });
    publishableApiKeyId = result[0]?.id;
  }
  if (!publishableApiKeyId) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "The default publishable API key could not be created.",
    );
  }
  if (!isLinked) {
    await linkSalesChannelsToApiKeyWorkflow(container).run({
      input: {
        id: publishableApiKeyId,
        add: [salesChannelId],
      },
    });
  }

  const { data: regions } = await query.graph({
    entity: "region",
    fields: ["id", "name", "currency_code", "countries.iso_2"],
  });
  const kenyaRegion = regions.find((region) => region.name === "Kenya");
  if (
    kenyaRegion &&
    (kenyaRegion.currency_code !== "kes" ||
      !kenyaRegion.countries?.some((country) => country?.iso_2 === "ke"))
  ) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      'The existing "Kenya" region must use KES and include Kenya.',
    );
  }
  if (!kenyaRegion) {
    if (regions.length > 0) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Existing regions need an explicit migration before the Kenya seed can run.",
      );
    }

    await createRegionsWorkflow(container).run({
      input: {
        regions: [
          {
            name: "Kenya",
            currency_code: "kes",
            countries: ["ke"],
            metadata: { store_policies_confirmed: false },
          },
        ],
      },
    });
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
    `Seeded Luxe & Lace store foundations for Kenya/KES. Product, price, inventory, fulfillment location, and shipping data await owner-supplied values.`,
  );
  logger.info(`Default sales channel: ${salesChannelId}`);
  logger.info(`Store: ${storeId}; publishable key: ${publishableApiKeyId}`);
}
