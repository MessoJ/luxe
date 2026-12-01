export type ProductOptionRow = {
  title?: string | null;
  values?: ({ value?: string | null } | null)[] | null;
} | null;

type ProductVariantOptionRow = {
  value?: string | null;
  option?: { title?: string | null } | null;
} | null

type ProductVariantRow = {
  options?: ProductVariantOptionRow[] | null;
} | null

/**
 * Flattens a product's options into `"<option title>:<value>"` entries, e.g.
 * `["Size:S", "Color:Red"]`. One field keeps the index simple; the storefront
 * splits on the first `:` to group the facet by option name.
 */
export function toOptionValues(
  options: ProductOptionRow[] | null | undefined,
): string[] {
  const flattened = (options ?? []).flatMap((option) => {
    const title = option?.title?.trim();

    if (!title) {
      return [];
    }

    return (option?.values ?? [])
      .map((optionValue) => optionValue?.value?.trim())
      .filter((value): value is string => Boolean(value))
      .map((value) => `${title}:${value}`);
  });

  // A value shared by several options would otherwise be counted twice.
  return Array.from(new Set(flattened));
}

export function toVariantSizeValues(
  variants: ProductVariantRow[] | null | undefined,
): string[] {
  const values = (variants ?? []).flatMap((variant) => {
    const options = new Map(
      (variant?.options ?? [])
        .map((option) => [
          option?.option?.title?.trim().toLocaleLowerCase("en-KE"),
          option?.value?.trim(),
        ])
        .filter(
          (entry): entry is [string, string] =>
            Boolean(entry[0]) && Boolean(entry[1]),
        ),
    )
    const band = options.get("band")
    const cup = options.get("cup")
    if (band && cup) {
      return [`${band}${cup}`]
    }

    return Array.from(options)
      .filter(([title]) => title.includes("size"))
      .map(([, value]) => value)
  })

  return Array.from(new Set(values))
}

export function toVariantColorValues(
  variants: ProductVariantRow[] | null | undefined,
): string[] {
  const values = (variants ?? []).flatMap((variant) =>
    (variant?.options ?? [])
      .filter((option) => {
        const title = option?.option?.title?.trim().toLocaleLowerCase("en-KE")
        return title === "color" || title === "colour"
      })
      .map((option) => option?.value?.trim())
      .filter((value): value is string => Boolean(value)),
  )

  return Array.from(new Set(values))
}
