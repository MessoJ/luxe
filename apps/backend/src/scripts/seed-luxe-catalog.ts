import { readFile } from "node:fs/promises"
import { resolve } from "node:path"
import type { ExecArgs } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
  ProductStatus,
} from "@medusajs/framework/utils"
import {
  createInventoryLevelsWorkflow,
  createLocationFulfillmentSetWorkflow,
  createProductCategoriesWorkflow,
  createProductsWorkflow,
  createStockLocationsWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
  createServiceZonesWorkflow,
  createShippingOptionsWorkflow,
  createPromotionsWorkflow,
  batchLinksWorkflow,
  updateServiceZonesWorkflow,
  uploadFilesWorkflow,
  updateProductsWorkflow,
  updateInventoryLevelsWorkflow,
  updateStockLocationsWorkflow,
  updateStoresWorkflow,
  updateRegionsWorkflow,
} from "@medusajs/medusa/core-flows"
import { LUXE_PAYSTACK_PROVIDER_ID } from "../modules/luxe-paystack/constants"
import { LUXE_DARAJA_PROVIDER_ID } from "../modules/luxe-daraja/constants"
import { LUXE_LOOKS_MODULE } from "../modules/luxe-looks/constants"
import type LuxeLooksModuleService from "../modules/luxe-looks/service"
import { LUXE_STOREFRONT_SETTINGS_MODULE } from "../modules/luxe-storefront-settings/constants"
import type LuxeStorefrontSettingsService from "../modules/luxe-storefront-settings/service"
import { LUXE_CONTENT_BLOCKS_MODULE } from "../modules/luxe-content-blocks/constants"
import type LuxeContentBlocksService from "../modules/luxe-content-blocks/service"
import { DEFAULT_STOREFRONT_SETTINGS } from "../data/luxe-storefront-settings"
import {
  LUXE_CATALOG,
  LUXE_CATALOG_CATEGORIES,
  type LuxeCatalogProduct,
} from "../data/luxe-catalog"
import { LUXE_APPROVED_LOOKS } from "../data/luxe-approved-looks"
import {
  LUXE_PROMOTION_CODES,
  LUXE_PROMOTION_CONTEXT,
} from "../data/luxe-approved-promotions"
import {
  getLuxeShippingOptionData,
  LUXE_SHIPPING_LOCATIONS,
  LUXE_SHIPPING_METHODS,
  LUXE_SHIPPING_ZONES,
} from "../data/luxe-shipping"

type StoreMetadata = Record<string, unknown> & {
  luxe_seed_assets?: Record<string, string>
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.values(value).every((item) => typeof item === "string")
  )
}

function productInput(
  product: LuxeCatalogProduct,
  categoryIds: Map<string, string>,
  imageUrl: string,
  salesChannelId: string,
  shippingProfileId: string,
) {
  return {
    title: product.title,
    handle: product.handle,
    description: product.description,
    status: ProductStatus.PUBLISHED,
    thumbnail: imageUrl,
    images: [{ url: imageUrl }],
    category_ids: product.categoryHandles.map((handle) => {
      const id = categoryIds.get(handle)
      if (!id) {
        throw new MedusaError(
          MedusaError.Types.NOT_FOUND,
          `Missing catalog category "${handle}"`,
        )
      }
      return id
    }),
    shipping_profile_id: shippingProfileId,
    sales_channels: [{ id: salesChannelId }],
    metadata: {
      hygiene_sealed: product.hygieneSealed,
      ...(product.compareAtPrice
        ? { compare_at_price_kes: product.compareAtPrice }
        : {}),
      seed_source: "owner-approved-phase-1",
    },
    options: product.options,
    variants: product.variants.map((variant) => ({
      title: Object.values(variant.options).join(" / "),
      sku: variant.sku,
      options: variant.options,
      manage_inventory: true,
      allow_backorder: false,
      prices: [{ amount: product.price, currency_code: "kes" }],
    })),
  }
}

export default async function seedLuxeCatalog({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const configuredPaymentProviderIds = [
    ...(process.env.PAYSTACK_PUBLIC_KEY && process.env.PAYSTACK_SECRET_KEY
      ? [LUXE_PAYSTACK_PROVIDER_ID]
      : []),
    ...(process.env.DARAJA_CONSUMER_KEY &&
    process.env.DARAJA_CONSUMER_SECRET &&
    process.env.DARAJA_SHORTCODE &&
    process.env.DARAJA_PASSKEY &&
    process.env.DARAJA_CALLBACK_URL &&
    process.env.DARAJA_TRANSACTION_TYPE &&
    process.env.DARAJA_ENVIRONMENT
      ? [LUXE_DARAJA_PROVIDER_ID]
      : []),
  ]
  if (configuredPaymentProviderIds.length > 0) {
    const { data: regions } = await query.graph({
      entity: "region",
      fields: ["id", "name", "currency_code", "payment_providers.id"],
    })
    const kenyaRegion = regions.find(
      (region) => region.name === "Kenya" && region.currency_code === "kes",
    )
    if (!kenyaRegion) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        "The Kenya/KES region is required to enable configured payment providers.",
      )
    }

    const providerIds = (kenyaRegion.payment_providers ?? []).flatMap(
      (provider) => (provider?.id ? [provider.id] : []),
    )
    const nextProviderIds = [
      ...new Set([...providerIds, ...configuredPaymentProviderIds]),
    ]
    if (nextProviderIds.length !== providerIds.length) {
      await updateRegionsWorkflow(container).run({
        input: {
          selector: { id: kenyaRegion.id },
          update: { payment_providers: nextProviderIds },
        },
      })
      logger.info(
        "Linked configured payment providers to the Kenya/KES region.",
      )
    }
  }

  const [
    { data: stores },
    { data: salesChannels },
    { data: shippingProfiles },
  ] = await Promise.all([
    query.graph({
      entity: "store",
      fields: ["id", "metadata"],
    }),
    query.graph({
      entity: "sales_channel",
      fields: ["id", "name"],
    }),
    query.graph({
      entity: "shipping_profile",
      fields: ["id", "name"],
    }),
  ])

  const store = stores[0]
  const salesChannel =
    salesChannels.find((channel) => channel.name === "Default Sales Channel") ??
    salesChannels[0]
  const shippingProfile = shippingProfiles[0]

  if (!store || !salesChannel || !shippingProfile) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Run the initial data seed before seeding the Luxe & Lace catalog.",
    )
  }

  const storeMetadata = (store.metadata ?? {}) as StoreMetadata
  const assetUrls: Record<string, string> = isStringRecord(
    storeMetadata.luxe_seed_assets,
  )
    ? storeMetadata.luxe_seed_assets
    : {}
  const assetNames = [
    ...new Set([
      ...LUXE_CATALOG.map((product) => product.image),
      ...LUXE_APPROVED_LOOKS.map((look) => look.hero_image_asset),
      ...LUXE_APPROVED_LOOKS.flatMap((look) =>
        Object.values(look.color_image_assets),
      ),
      "category-bras-editorial.jpeg",
      "category-lingerie-editorial.jpeg",
      "category-sleepwear-editorial.jpeg",
      "editorial-new-arrivals.jpeg",
    ]),
  ]
  const expectedAssetPrefix = `${process.env.BACKEND_URL ?? "http://localhost:9000"}/static/`
  const usingVercelBlob = Boolean(process.env.BLOB_READ_WRITE_TOKEN)

  for (const filename of assetNames) {
    const existingUrl = assetUrls[filename]
    if (
      existingUrl &&
      (usingVercelBlob
        ? existingUrl.includes(".blob.vercel-storage.com/")
        : existingUrl.startsWith(expectedAssetPrefix))
    ) {
      continue
    }

    const content = await readFile(
      resolve(process.cwd(), "../../assets/seed-media", filename),
    )
    const { result } = await uploadFilesWorkflow(container).run({
      input: {
        files: [
          {
            filename,
            mimeType: "image/jpeg",
            content: content.toString("base64"),
            access: "public",
          },
        ],
      },
    })
    const uploaded = result[0]
    if (!uploaded?.url) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        `File Module did not return a URL for "${filename}".`,
      )
    }

    assetUrls[filename] = uploaded.url
    await updateStoresWorkflow(container).run({
      input: {
        selector: { id: store.id },
        update: {
          metadata: {
            ...storeMetadata,
            luxe_seed_assets: assetUrls,
          },
        },
      },
    })
  }

  const categoryMetadataByHandle: Record<
    string,
    { image: string; subtitle: string }
  > = {
    bras: {
      image: "category-bras-editorial.jpeg",
      subtitle: "Everyday comfort, elevated.",
    },
    lingerie: {
      image: "category-lingerie-editorial.jpeg",
      subtitle: "Delicate lace. Timeless allure.",
    },
    sleepwear: {
      image: "category-sleepwear-editorial.jpeg",
      subtitle: "Soft silk & breathable lounge.",
    },
    panties: {
      image: "seamless-panties-bikini.jpeg",
      subtitle: "Zero-VPL second-skin fit.",
    },
    essentials: {
      image: "boob-tape-kit.jpeg",
      subtitle: "Invisible support for any neckline.",
    },
    "period-care-packages": {
      image: "period-care-package.jpeg",
      subtitle: "Thoughtful comfort & care.",
    },
    "other-packages": {
      image: "gstring-gift-package.jpeg",
      subtitle: "Curated sets ready to gift.",
    },
  }

  const categoryHandles = LUXE_CATALOG_CATEGORIES.map(
    (category) => category.handle,
  )
  const { data: existingCategories } = await query.graph({
    entity: "product_category",
    fields: ["id", "handle", "metadata"],
    filters: { handle: categoryHandles },
  })
  const existingCategoryHandles = new Set(
    existingCategories.map((category) => category.handle),
  )
  const missingCategories = LUXE_CATALOG_CATEGORIES.filter(
    (category) => !existingCategoryHandles.has(category.handle),
  )

  if (missingCategories.length) {
    await createProductCategoriesWorkflow(container).run({
      input: {
        product_categories: missingCategories.map((category) => {
          const meta = categoryMetadataByHandle[category.handle]
          return {
            name: category.name,
            handle: category.handle,
            is_active: true,
            metadata: meta
              ? {
                  thumbnail_url: assetUrls[meta.image] ?? null,
                  subtitle: meta.subtitle,
                }
              : undefined,
          }
        }),
      },
    })
  }

  const productModuleService = container.resolve(Modules.PRODUCT)
  for (const existingCategory of existingCategories) {
    const meta = categoryMetadataByHandle[existingCategory.handle]
    if (!meta) continue
    const expectedThumbnail = assetUrls[meta.image] ?? null
    const currentMeta = (existingCategory.metadata ?? {}) as Record<
      string,
      unknown
    >
    if (
      currentMeta.thumbnail_url !== expectedThumbnail ||
      currentMeta.subtitle !== meta.subtitle
    ) {
      await productModuleService.updateProductCategories(existingCategory.id, {
        metadata: {
          ...currentMeta,
          thumbnail_url: expectedThumbnail,
          subtitle: meta.subtitle,
        },
      })
    }
  }

  const { data: categories } = await query.graph({
    entity: "product_category",
    fields: ["id", "handle"],
    filters: { handle: categoryHandles },
  })
  const categoryIds = new Map(
    categories.map((category) => [category.handle, category.id]),
  )

  const locationName = "Nairobi Central Dispatch Hub"
  const { data: existingLocations } = await query.graph({
    entity: "stock_location",
    fields: [
      "id",
      "name",
      "metadata",
      "sales_channels.id",
      "fulfillment_providers.id",
      "fulfillment_sets.id",
      "fulfillment_sets.name",
      "fulfillment_sets.type",
      "fulfillment_sets.service_zones.id",
      "fulfillment_sets.service_zones.name",
      "fulfillment_sets.service_zones.geo_zones.id",
      "fulfillment_sets.service_zones.geo_zones.city",
      "fulfillment_sets.service_zones.geo_zones.province_code",
    ],
    filters: { name: locationName },
  })
  let stockLocationId = existingLocations[0]?.id
  const linkedSalesChannels = new Set(
    (existingLocations[0]?.sales_channels ?? [])
      .filter((channel) => channel !== null)
      .map((channel) => channel.id),
  )

  if (!stockLocationId) {
    const { result } = await createStockLocationsWorkflow(container).run({
      input: {
        locations: [
          {
            name: locationName,
            address: {
              address_1: "Westlands / Nairobi CBD Dispatch Area",
              city: "Nairobi",
              country_code: "ke",
              province: "Nairobi",
            },
            metadata: {
              walk_in_pickup_enabled: false,
              dispatch_hours: "Monday-Saturday 08:00-18:00 EAT",
              same_day_dispatch_cutoff: "14:00 EAT",
              closed_on_sundays: true,
              closed_on_public_holidays: true,
              coordinates: {
                lat: -1.264792,
                lng: 36.801944,
              },
            },
          },
        ],
      },
    })
    stockLocationId = result[0]?.id
  }

  if (!stockLocationId) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "The Nairobi stock location could not be created.",
    )
  }

  const linkedFulfillmentProviders = new Set(
    (existingLocations[0]?.fulfillment_providers ?? [])
      .filter((provider) => provider !== null)
      .map((provider) => provider.id),
  )
  const shippingProviderId = "luxe-manual_manual"
  if (!linkedFulfillmentProviders.has(shippingProviderId)) {
    await batchLinksWorkflow(container).run({
      input: {
        create: [
          {
            [Modules.STOCK_LOCATION]: { stock_location_id: stockLocationId },
            [Modules.FULFILLMENT]: {
              fulfillment_provider_id: shippingProviderId,
            },
          },
        ],
        delete: [],
      },
    })
  }

  if (!linkedSalesChannels.has(salesChannel.id)) {
    await linkSalesChannelsToStockLocationWorkflow(container).run({
      input: {
        id: stockLocationId,
        add: [salesChannel.id],
      },
    })
  }

  const desiredLocationMetadata = {
    ...(existingLocations[0]?.metadata ?? {}),
    walk_in_pickup_enabled: false,
    dispatch_hours: "Monday-Saturday 08:00-18:00 EAT",
    same_day_dispatch_cutoff: "14:00 EAT",
    closed_on_sundays: true,
    closed_on_public_holidays: true,
    coordinates: {
      lat: -1.264792,
      lng: 36.801944,
    },
  }
  if (
    JSON.stringify(existingLocations[0]?.metadata ?? {}) !==
    JSON.stringify(desiredLocationMetadata)
  ) {
    await updateStockLocationsWorkflow(container).run({
      input: {
        selector: { id: stockLocationId },
        update: { metadata: desiredLocationMetadata },
      },
    })
  }

  let deliverySet = existingLocations[0]?.fulfillment_sets
    ?.filter((set) => set != null)
    .find(
      (set) => set.name === "Luxe Kenya Delivery" && set.type === "shipping",
    )
  if (!deliverySet) {
    await createLocationFulfillmentSetWorkflow(container).run({
      input: {
        location_id: stockLocationId,
        fulfillment_set_data: {
          name: "Luxe Kenya Delivery",
          type: "shipping",
        },
      },
    })

    const { data: locationsWithFulfillmentSets } = await query.graph({
      entity: "stock_location",
      fields: [
        "id",
        "fulfillment_sets.id",
        "fulfillment_sets.name",
        "fulfillment_sets.type",
        "fulfillment_sets.service_zones.id",
        "fulfillment_sets.service_zones.name",
        "fulfillment_sets.service_zones.geo_zones.id",
        "fulfillment_sets.service_zones.geo_zones.city",
        "fulfillment_sets.service_zones.geo_zones.province_code",
      ],
      filters: { id: stockLocationId },
    })
    deliverySet = locationsWithFulfillmentSets[0]?.fulfillment_sets
      ?.filter((set) => set != null)
      .find(
        (set) => set.name === "Luxe Kenya Delivery" && set.type === "shipping",
      )
  }

  if (!deliverySet) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "The Nairobi delivery fulfillment set could not be created.",
    )
  }
  const deliverySetId = deliverySet.id

  const existingZones = deliverySet.service_zones ?? []
  const zoneIds = new Map(existingZones.map((zone) => [zone.name, zone.id]))
  const missingZones = LUXE_SHIPPING_ZONES.filter(
    (zone) => !zoneIds.has(`${zone.code} - ${zone.name}`),
  )

  if (missingZones.length) {
    await createServiceZonesWorkflow(container).run({
      input: {
        data: missingZones.map((zone) => ({
          name: `${zone.code} - ${zone.name}`,
          fulfillment_set_id: deliverySetId,
          geo_zones: LUXE_SHIPPING_LOCATIONS.filter(
            (location) => location.zoneCode === zone.code,
          ).map((location) => ({
            type: "city" as const,
            country_code: "ke",
            province_code: location.provinceCode,
            city: location.city,
          })),
        })),
      },
    })
  }

  const { data: locationsWithDeliveryZones } = await query.graph({
    entity: "stock_location",
    fields: [
      "id",
      "fulfillment_sets.id",
      "fulfillment_sets.name",
      "fulfillment_sets.type",
      "fulfillment_sets.service_zones.id",
      "fulfillment_sets.service_zones.name",
      "fulfillment_sets.service_zones.geo_zones.city",
      "fulfillment_sets.service_zones.geo_zones.province_code",
    ],
    filters: { id: stockLocationId },
  })
  deliverySet = locationsWithDeliveryZones[0]?.fulfillment_sets
    ?.filter((set) => set != null)
    .find(
      (set) => set.name === "Luxe Kenya Delivery" && set.type === "shipping",
    )
  for (const zone of LUXE_SHIPPING_ZONES) {
    const name = `${zone.code} - ${zone.name}`
    const existing = deliverySet?.service_zones?.find(
      (serviceZone) => serviceZone.name === name,
    )
    const expectedGeoZones = LUXE_SHIPPING_LOCATIONS.filter(
      (location) => location.zoneCode === zone.code,
    )
    const actualGeoZones = existing?.geo_zones ?? []
    const actualByKey = new Map(
      actualGeoZones.map((geoZone) => [
        `${geoZone.province_code}:${geoZone.city}`,
        geoZone,
      ]),
    )
    const expectedKeys = new Set(
      expectedGeoZones.map(
        (location) => `${location.provinceCode}:${location.city}`,
      ),
    )
    const previousNairobiFallback =
      zone.code === "KE-UPCOUNTRY-OTHER"
        ? "ke-30:Other town - Nairobi City"
        : undefined
    const hasUnexpectedOrDuplicateGeoZones =
      actualByKey.size !== actualGeoZones.length ||
      actualGeoZones.some((geoZone) => {
        const key = `${geoZone.province_code}:${geoZone.city}`
        return !expectedKeys.has(key) && key !== previousNairobiFallback
      })

    if (!existing || hasUnexpectedOrDuplicateGeoZones) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Shipping zone "${name}" contains an unapproved or duplicate area.`,
      )
    }

    if (
      expectedGeoZones.length !== actualGeoZones.length ||
      actualGeoZones.some(
        (geoZone) =>
          !expectedKeys.has(`${geoZone.province_code}:${geoZone.city}`),
      )
    ) {
      await updateServiceZonesWorkflow(container).run({
        input: {
          selector: { id: existing.id },
          update: {
            geo_zones: expectedGeoZones.map((location) => {
              const key = `${location.provinceCode}:${location.city}`
              const existingGeoZone = actualByKey.get(key)
              return {
                ...(existingGeoZone ? { id: existingGeoZone.id } : {}),
                type: "city" as const,
                country_code: "ke",
                province_code: location.provinceCode,
                city: location.city,
              }
            }),
          },
        },
      })
    }
  }

  const { data: updatedLocationsWithDeliveryZones } = await query.graph({
    entity: "stock_location",
    fields: [
      "id",
      "fulfillment_sets.id",
      "fulfillment_sets.name",
      "fulfillment_sets.type",
      "fulfillment_sets.service_zones.id",
      "fulfillment_sets.service_zones.name",
      "fulfillment_sets.service_zones.geo_zones.id",
      "fulfillment_sets.service_zones.geo_zones.city",
      "fulfillment_sets.service_zones.geo_zones.province_code",
    ],
    filters: { id: stockLocationId },
  })
  deliverySet = updatedLocationsWithDeliveryZones[0]?.fulfillment_sets
    ?.filter((set) => set != null)
    .find(
      (set) => set.name === "Luxe Kenya Delivery" && set.type === "shipping",
    )
  const deliveryZoneIds = new Map(
    (deliverySet?.service_zones ?? []).map((zone) => [zone.name, zone.id]),
  )

  for (const zone of LUXE_SHIPPING_ZONES) {
    const name = `${zone.code} - ${zone.name}`
    const existing = deliverySet?.service_zones?.find(
      (serviceZone) => serviceZone.name === name,
    )
    const expectedGeoZones = LUXE_SHIPPING_LOCATIONS.filter(
      (location) => location.zoneCode === zone.code,
    )
    const actualGeoZones = existing?.geo_zones ?? []
    const expectedKeys = expectedGeoZones
      .map((location) => `${location.provinceCode}:${location.city}`)
      .sort()
    const actualKeys = actualGeoZones
      .map((geoZone) => `${geoZone.province_code}:${geoZone.city}`)
      .sort()

    if (
      !existing ||
      expectedKeys.length !== actualKeys.length ||
      expectedKeys.some((key, index) => key !== actualKeys[index])
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Shipping zone "${name}" could not be reconciled to its configured areas.`,
      )
    }
  }

  const { data: existingShippingOptions } = await query.graph({
    entity: "shipping_option",
    fields: [
      "id",
      "name",
      "service_zone_id",
      "provider_id",
      "price_type",
      "data",
    ],
  })
  const shippingOptionsByName = new Map(
    existingShippingOptions.map((option) => [option.name, option]),
  )
  const missingShippingOptions = LUXE_SHIPPING_METHODS.flatMap((method) => {
    const zoneName = `${method.zoneCode} - ${
      LUXE_SHIPPING_ZONES.find((zone) => zone.code === method.zoneCode)?.name
    }`
    const serviceZoneId = deliveryZoneIds.get(zoneName)
    if (!serviceZoneId) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Missing service zone for shipping method "${method.name}".`,
      )
    }

    const existing = shippingOptionsByName.get(method.name)
    if (existing) {
      if (
        existing.service_zone_id !== serviceZoneId ||
        existing.provider_id !== shippingProviderId ||
        existing.price_type !== "calculated"
      ) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          `Existing shipping option "${method.name}" conflicts with the approved configuration.`,
        )
      }
      return []
    }

    return [
      {
        name: method.name,
        service_zone_id: serviceZoneId,
        shipping_profile_id: shippingProfile.id,
        provider_id: shippingProviderId,
        type: {
          label: method.name,
          description: method.deliveryEstimate,
          code: method.code,
        },
        price_type: "calculated" as const,
        data: getLuxeShippingOptionData(method),
      },
    ]
  })

  if (missingShippingOptions.length) {
    await createShippingOptionsWorkflow(container).run({
      input: missingShippingOptions,
    })
  }

  const { data: existingProducts } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "thumbnail", "metadata"],
  })
  const existingByHandle = new Map(
    existingProducts.map((product) => [product.handle, product]),
  )
  const existingHandles = new Set(existingByHandle.keys())
  const newProducts = LUXE_CATALOG.filter(
    (product) => !existingHandles.has(product.handle),
  )

  if (newProducts.length) {
    await createProductsWorkflow(container).run({
      input: {
        products: newProducts.map((product) => {
          const imageUrl = assetUrls[product.image]
          if (!imageUrl) {
            throw new MedusaError(
              MedusaError.Types.NOT_FOUND,
              `Missing uploaded catalog image "${product.image}".`,
            )
          }
          return productInput(
            product,
            categoryIds,
            imageUrl,
            salesChannel.id,
            shippingProfile.id,
          )
        }),
      },
    })
  }

  const updatedProducts = LUXE_CATALOG.flatMap((product) => {
    const existing = existingByHandle.get(product.handle)
    if (
      !existing ||
      existing.metadata?.seed_source !== "owner-approved-phase-1" ||
      existing.thumbnail === assetUrls[product.image]
    ) {
      return []
    }

    return [
      {
        id: existing.id,
        thumbnail: assetUrls[product.image],
        images: [{ url: assetUrls[product.image] }],
      },
    ]
  })

  if (updatedProducts.length) {
    await updateProductsWorkflow(container).run({
      input: { products: updatedProducts },
    })
  }

  const skuStocks = new Map(
    LUXE_CATALOG.flatMap((product) =>
      product.variants.map(
        (variant) => [variant.sku, variant.stockedQuantity] as const,
      ),
    ),
  )
  const { data: inventoryItems } = await query.graph({
    entity: "inventory_item",
    fields: ["id", "sku"],
    filters: { sku: [...skuStocks.keys()] },
  })
  const inventoryItemIds = new Set(
    inventoryItems.map((item) => item.sku).filter(Boolean),
  )
  const missingSkus = [...skuStocks.keys()].filter(
    (sku) => !inventoryItemIds.has(sku),
  )
  if (missingSkus.length) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `No inventory item was created for SKU(s): ${missingSkus.join(", ")}`,
    )
  }

  const itemIdBySku = new Map(
    inventoryItems
      .filter((item) => item.sku)
      .map((item) => [item.sku, item.id]),
  )
  const { data: existingLevels } = await query.graph({
    entity: "inventory_level",
    fields: [
      "inventory_item_id",
      "location_id",
      "stocked_quantity",
      "reserved_quantity",
    ],
    filters: {
      inventory_item_id: inventoryItems.map((item) => item.id),
      location_id: stockLocationId,
    },
  })
  const existingLevelKeys = new Set(
    existingLevels.map(
      (level) => `${level.inventory_item_id}:${level.location_id}`,
    ),
  )
  const missingLevels = [...skuStocks].flatMap(([sku, stocked_quantity]) => {
    const inventory_item_id = itemIdBySku.get(sku)
    if (
      !inventory_item_id ||
      existingLevelKeys.has(`${inventory_item_id}:${stockLocationId}`)
    ) {
      return []
    }
    return [
      {
        inventory_item_id,
        location_id: stockLocationId,
        stocked_quantity,
      },
    ]
  })

  if (missingLevels.length) {
    await createInventoryLevelsWorkflow(container).run({
      input: { inventory_levels: missingLevels },
    })
  }

  if (
    process.env.NODE_ENV === "development" ||
    process.env.NODE_ENV === "test"
  ) {
    const levelUpdates = [...skuStocks].flatMap(([sku, stocked_quantity]) => {
      const inventory_item_id = itemIdBySku.get(sku)
      const level = existingLevels.find(
        (candidate) =>
          candidate.inventory_item_id === inventory_item_id &&
          candidate.location_id === stockLocationId,
      )
      if (!inventory_item_id || !level) {
        return []
      }

      return [
        {
          inventory_item_id,
          location_id: stockLocationId,
          stocked_quantity: stocked_quantity + level.reserved_quantity,
        },
      ]
    })

    if (levelUpdates.length) {
      await updateInventoryLevelsWorkflow(container).run({
        input: { updates: levelUpdates },
      })
      logger.info(
        `Reconciled ${levelUpdates.length} seeded inventory levels for the non-production environment.`,
      )
    }
  }

  const lookProductHandles = [
    ...new Set(
      LUXE_APPROVED_LOOKS.flatMap((look) =>
        look.items.map((item) => item.product_handle),
      ),
    ),
  ]
  const { data: lookProducts } = await query.graph({
    entity: "product",
    fields: ["id", "handle"],
    filters: { handle: lookProductHandles },
  })
  const lookProductIds = new Map(
    lookProducts.map((product) => [product.handle, product.id]),
  )
  const missingLookProducts = lookProductHandles.filter(
    (handle) => !lookProductIds.has(handle),
  )
  if (missingLookProducts.length) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Cannot seed approved looks; missing product handle(s): ${missingLookProducts.join(", ")}`,
    )
  }

  const looksService =
    container.resolve<LuxeLooksModuleService>(LUXE_LOOKS_MODULE)
  const existingLooks = await looksService.listLooks()
  const existingLookItems = await looksService.listLookItems()
  let createdLooks = 0

  for (const approvedLook of LUXE_APPROVED_LOOKS) {
    const existing = existingLooks.find(
      (look) => look.look_number === approvedLook.look_number,
    )
    const heroImageUrl =
      assetUrls[approvedLook.hero_image_asset] ?? approvedLook.hero_image_url
    const colorImages = Object.fromEntries(
      Object.entries(approvedLook.color_image_assets)
        .map(([color, filename]) => [color, assetUrls[filename]])
        .filter((entry): entry is [string, string] => Boolean(entry[1])),
    )
    const lookFields = {
      look_number: approvedLook.look_number,
      title: approvedLook.title,
      handle: approvedLook.handle,
      sort_order: approvedLook.sort_order,
      subtitle: approvedLook.subtitle,
      description: approvedLook.description,
      hero_image_url: heroImageUrl,
      cutout_image_url: approvedLook.cutout_image_url,
      metadata: {
        ...approvedLook.metadata,
        color_images: colorImages,
      },
      bundle_price_kes: approvedLook.bundle_price_kes,
      compare_at_price_kes: approvedLook.compare_at_price_kes,
      status: approvedLook.status,
    }

    let lookId = existing?.id
    if (existing) {
      const hasApprovedFields =
        existing.look_number === lookFields.look_number &&
        existing.title === lookFields.title &&
        existing.handle === lookFields.handle &&
        existing.sort_order === lookFields.sort_order &&
        existing.subtitle === lookFields.subtitle &&
        existing.description === lookFields.description &&
        existing.hero_image_url === lookFields.hero_image_url &&
        existing.cutout_image_url === lookFields.cutout_image_url &&
        JSON.stringify(existing.metadata) ===
          JSON.stringify(lookFields.metadata) &&
        existing.bundle_price_kes === lookFields.bundle_price_kes &&
        existing.compare_at_price_kes === lookFields.compare_at_price_kes &&
        existing.status === lookFields.status
      if (!hasApprovedFields) {
        await looksService.updateLooks({
          id: existing.id,
          ...lookFields,
        })
      }
    } else {
      const created = await looksService.createLooks({
        ...lookFields,
        hotspots: { points: [] },
      })
      lookId = created.id
      createdLooks += 1
    }

    if (!lookId) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        `Could not resolve the ID for ${approvedLook.look_number}.`,
      )
    }

    const expectedItems = approvedLook.items.map((item) => {
      const productId = lookProductIds.get(item.product_handle)
      if (!productId) {
        throw new MedusaError(
          MedusaError.Types.NOT_FOUND,
          `Cannot seed ${approvedLook.look_number}; product "${item.product_handle}" was not found.`,
        )
      }

      return {
        look_id: lookId,
        product_id: productId,
        label: item.label,
        position: item.position,
        quantity: 1,
      }
    })
    const currentItems = existingLookItems
      .filter((item) => item.look_id === lookId)
      .sort((left, right) => left.position - right.position)
    const hasApprovedItems =
      currentItems.length === expectedItems.length &&
      expectedItems.every((expected, index) => {
        const current = currentItems[index]
        return (
          current?.product_id === expected.product_id &&
          current.label === expected.label &&
          current.position === expected.position &&
          current.quantity === expected.quantity
        )
      })

    if (currentItems.length && !hasApprovedItems) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `${approvedLook.look_number} already has pieces that differ from the approved seed.`,
      )
    }
    const finalItems = currentItems.length
      ? currentItems
      : await looksService.createLookItems(expectedItems)

    const resolvedHotspots = {
      points: approvedLook.hotspots.points.flatMap((point) => {
        const productId = lookProductIds.get(point.product_handle)
        const matchedItem = finalItems.find(
          (item) => item.product_id === productId,
        )
        if (!matchedItem) {
          return []
        }
        return [
          {
            look_item_id: matchedItem.id,
            x: Number(point.x),
            y: Number(point.y),
          },
        ]
      }),
    }

    if (
      JSON.stringify(existing?.hotspots ?? { points: [] }) !==
      JSON.stringify(resolvedHotspots)
    ) {
      await looksService.updateLooks({
        id: lookId,
        hotspots: resolvedHotspots,
      })
    }
  }

  const settingsService = container.resolve<LuxeStorefrontSettingsService>(
    LUXE_STOREFRONT_SETTINGS_MODULE,
  )
  const existingSetting = (
    await settingsService.listSettings({ key: "storefront" })
  )[0]
  const editorialImageUrl = assetUrls["editorial-new-arrivals.jpeg"] ?? null
  if (!existingSetting) {
    await settingsService.createSettings({
      key: "storefront",
      settings: {
        ...DEFAULT_STOREFRONT_SETTINGS,
        homepage_editorial_image_url: editorialImageUrl,
      },
    })
  } else {
    const currentSettings = (existingSetting.settings ??
      DEFAULT_STOREFRONT_SETTINGS) as Record<string, unknown>
    if (currentSettings.homepage_editorial_image_url !== editorialImageUrl) {
      await settingsService.updateSettings({
        id: existingSetting.id,
        settings: {
          ...currentSettings,
          homepage_editorial_image_url: editorialImageUrl,
        },
      })
    }
  }

  const contentBlocksService = container.resolve<LuxeContentBlocksService>(
    LUXE_CONTENT_BLOCKS_MODULE,
  )
  const existingAnnouncements = await contentBlocksService.listContentBlocks({
    slot: "announcement_bar",
  })
  if (!existingAnnouncements.length) {
    await contentBlocksService.createContentBlocks({
      slot: "announcement_bar",
      title: "Standard delivery threshold",
      body: "Free standard delivery over KES 5,000",
      cta_label: "Shop now",
      link_target: "/store",
      position: 0,
      status: "published",
      starts_at: null,
      ends_at: null,
      image_url: null,
      metadata: { seeded: true },
    })
  }

  const pantiesCategoryId = categoryIds.get("panties")
  const christmasPajamasId = lookProductIds.get("christmas-tartan-pajamas")
  if (!pantiesCategoryId || !christmasPajamasId) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "The approved promotion seed requires the Panties category and Christmas pajamas product.",
    )
  }

  const approvedPromotions = [
    {
      code: LUXE_PROMOTION_CODES.welcome,
      type: "standard" as const,
      status: "active" as const,
      is_automatic: false,
      is_tax_inclusive: true,
      limit: null,
      application_method: {
        type: "percentage" as const,
        target_type: "items" as const,
        allocation: "across" as const,
        value: 10,
        currency_code: "kes",
      },
      rules: [
        {
          attribute: "item_subtotal",
          operator: "gte" as const,
          values: ["2000"],
        },
        {
          attribute: LUXE_PROMOTION_CONTEXT.welcomeEligible,
          operator: "eq" as const,
          values: ["true"],
        },
      ],
    },
    {
      code: LUXE_PROMOTION_CODES.panties,
      type: "standard" as const,
      status: "active" as const,
      is_automatic: true,
      is_tax_inclusive: true,
      limit: null,
      application_method: {
        type: "percentage" as const,
        target_type: "items" as const,
        allocation: "across" as const,
        value: 15,
        currency_code: "kes",
        target_rules: [
          {
            attribute: "items.product.categories.id",
            operator: "eq" as const,
            values: [pantiesCategoryId],
          },
        ],
      },
      rules: [
        {
          attribute: LUXE_PROMOTION_CONTEXT.pantiesEligible,
          operator: "eq" as const,
          values: ["true"],
        },
      ],
    },
    {
      code: LUXE_PROMOTION_CODES.festive,
      type: "standard" as const,
      status: "inactive" as const,
      is_automatic: false,
      is_tax_inclusive: true,
      limit: null,
      application_method: {
        type: "percentage" as const,
        target_type: "items" as const,
        allocation: "across" as const,
        value: 15,
        currency_code: "kes",
        target_rules: [
          {
            attribute: "items.product.id",
            operator: "eq" as const,
            values: [christmasPajamasId],
          },
        ],
      },
    },
  ]
  const promotionCodes = approvedPromotions.map((promotion) => promotion.code)
  const { data: existingPromotions } = await query.graph({
    entity: "promotion",
    fields: [
      "id",
      "code",
      "status",
      "is_automatic",
      "is_tax_inclusive",
      "type",
      "application_method.value",
      "application_method.type",
      "application_method.target_type",
    ],
    filters: { code: promotionCodes },
  })
  const existingPromotionCodes = new Set(
    existingPromotions.map((promotion) => promotion.code),
  )

  for (const approvedPromotion of approvedPromotions) {
    const existing = existingPromotions.find(
      (promotion) => promotion.code === approvedPromotion.code,
    )
    if (!existing) {
      continue
    }

    if (
      existing.status !== approvedPromotion.status ||
      existing.is_automatic !== approvedPromotion.is_automatic ||
      existing.is_tax_inclusive !== true ||
      existing.type !== "standard" ||
      Number(existing.application_method?.value) !==
        approvedPromotion.application_method.value ||
      existing.application_method?.type !== "percentage" ||
      existing.application_method?.target_type !== "items"
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Existing promotion "${approvedPromotion.code}" differs from the approved seed.`,
      )
    }
  }

  const missingPromotions = approvedPromotions.filter(
    (promotion) => !existingPromotionCodes.has(promotion.code),
  )
  if (missingPromotions.length) {
    await createPromotionsWorkflow(container).run({
      input: { promotionsData: missingPromotions },
    })
  }

  const search = container.resolve(Modules.SEARCH)
  await search.reindex({ index: "product", strategy: "swap" })

  logger.info(
    `Seeded ${newProducts.length} of ${LUXE_CATALOG.length} approved products; ${missingCategories.length} categories and ${missingLevels.length} inventory levels created.`,
  )
  logger.info(
    `Seeded ${createdLooks} of ${LUXE_APPROVED_LOOKS.length} owner-approved looks.`,
  )
  logger.info(
    `Seeded ${missingPromotions.length} of ${approvedPromotions.length} owner-approved promotions; FESTIVE15 remains inactive until dates are set.`,
  )
  logger.info(
    `Configured ${LUXE_SHIPPING_ZONES.length} non-overlapping Kenya delivery zones and ${missingShippingOptions.length} shipping options.`,
  )
  logger.info(
    `Uploaded assets are served by the Medusa File Module. Products use KES prices and Kenya stock location "${locationName}".`,
  )
}
