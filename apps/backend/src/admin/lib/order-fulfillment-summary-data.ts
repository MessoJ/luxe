export const formatDiscreetPackaging = (value: unknown) =>
  typeof value === "boolean" ? (value ? "Yes" : "No") : "Not recorded"

export const formatShippingMethods = (
  methods?: Array<{ name?: string | null }> | null,
) =>
  methods
    ?.map((method) => method.name?.trim())
    .filter((name): name is string => Boolean(name))
    .join(", ") || "Not recorded"
