import type { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import { deleteProductCategoriesWorkflow } from "@medusajs/medusa/core-flows"

const LEGACY_CATEGORIES = {
  shirts: "Shirts",
  sweatshirts: "Sweatshirts",
  merch: "Merch",
  pants: "Pants",
} as const

type CategoryRecord = {
  id: string
  handle: string
  name: string
  parent_category_id: string | null
  category_children?: { id: string }[] | null
}

type ProductRecord = {
  id: string
  handle: string
  status: string
  categories?: { id: string; handle: string }[] | null
}

export default async function cleanupLegacyCategories({
  container,
}: {
  container: MedusaContainer
}) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const [{ data: categories }, { data: products }] = await Promise.all([
    query.graph({
      entity: "product_category",
      fields: [
        "id",
        "name",
        "handle",
        "parent_category_id",
        "category_children.id",
      ],
      pagination: { take: 100 },
    }),
    query.graph({
      entity: "product",
      fields: ["id", "handle", "status", "categories.id", "categories.handle"],
      pagination: { take: 10000 },
    }),
  ])
  const allCategories = categories as CategoryRecord[]
  const allProducts = products as ProductRecord[]
  if (allProducts.length === 10000 || allCategories.length === 100) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "The category audit hit its safety limit; no categories were removed.",
    )
  }

  const legacyCategories = allCategories.filter(
    (category) =>
      Object.prototype.hasOwnProperty.call(
        LEGACY_CATEGORIES,
        category.handle,
      ),
  )
  const auditedCategories = legacyCategories.map((category) => ({
    ...category,
    linkedProducts: allProducts
      .filter((product) =>
        product.categories?.some(
          (linkedCategory) => linkedCategory.id === category.id,
        ),
      )
      .map((product) => `${product.handle} (${product.status})`),
  }))

  for (const category of auditedCategories) {
    if (
      LEGACY_CATEGORIES[category.handle as keyof typeof LEGACY_CATEGORIES] !==
        category.name ||
      category.parent_category_id ||
      category.category_children?.length
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Legacy category "${category.handle}" no longer matches the safe cleanup contract.`,
      )
    }

    if (category.linkedProducts.length) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Legacy category "${category.handle}" is linked to products: ${category.linkedProducts.join(", ")}. No categories were removed.`,
      )
    }
  }

  if (!legacyCategories.length) {
    logger.info("No legacy Medusa product categories remain.")
    return
  }

  logger.info(
    `Audited legacy categories: ${auditedCategories
      .map(
        ({ handle, category_children, linkedProducts }) =>
          `${handle}: ${linkedProducts.length} product links, ${category_children?.length ?? 0} child categories`,
      )
      .join("; ")}.`,
  )
  if (process.env.CONFIRM_LEGACY_CATEGORY_CLEANUP !== "true") {
    logger.info(
      "Dry run only. Set CONFIRM_LEGACY_CATEGORY_CLEANUP=true to remove these unlinked categories.",
    )
    return
  }

  const ids = legacyCategories.map((category) => category.id)
  await deleteProductCategoriesWorkflow(container).run({ input: ids })

  const { data: remaining } = await query.graph({
    entity: "product_category",
    fields: ["id", "handle"],
    filters: { id: ids },
    pagination: { take: ids.length },
  })
  if (remaining.length) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Legacy category cleanup did not remove every audited category.",
    )
  }

  logger.info(
    `Removed unlinked starter categories: ${legacyCategories
      .map((category) => category.handle)
      .join(", ")}.`,
  )
}
