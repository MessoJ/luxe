import { defineRouteConfig } from "@medusajs/admin-sdk"
import {
  Badge,
  Button,
  Container,
  Heading,
  Input,
  Label,
  Select,
  Switch,
  Textarea,
} from "@medusajs/ui"
import type { HttpTypes } from "@medusajs/framework/types"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { PointerEvent, ReactNode } from "react"
import { useEffect, useState } from "react"
import {
  FIT_SILHOUETTES,
  GARMENT_3D_COVERAGES,
  GARMENT_3D_FABRICS,
  GARMENT_3D_TYPES,
  resolveColorHex,
  type Garment3dConfig,
} from "../../../lib/luxe-garment-3d"
import { sdk } from "../../lib/sdk"
import { LuxePageHeader } from "../../components/luxe-admin-ui"
import { AdminMannequin3DPreview } from "../../components/luxe-mannequin-3d"

type LookItem = {
  id?: string
  look_id?: string
  product_id: string
  label: string
  position: number
  quantity: number
}

type Hotspot = {
  look_item_id: string
  x: number
  y: number
}

type Look = {
  id: string
  look_number: string
  title: string
  handle: string
  subtitle: string | null
  sort_order: number
  description: string | null
  hero_image_url: string | null
  cutout_image_url: string | null
  hotspots: { points: Hotspot[] }
  metadata: Record<string, unknown> | null
  bundle_price_kes: number
  compare_at_price_kes: number | null
  status: "draft" | "published" | "archived"
  items: LookItem[]
}

type LookResponse = { look: Look }
type LooksResponse = { looks: Look[] }
type ProductsResponse = HttpTypes.AdminProductListResponse
type Product = HttpTypes.AdminProduct

type LookForm = Omit<Look, "id" | "items"> & { id?: string; items: LookItem[] }

const emptyLook = (lookNumber: string): LookForm => ({
  look_number: lookNumber,
  title: "",
  handle: "",
  subtitle: "",
  sort_order: 0,
  description: "",
  hero_image_url: null,
  cutout_image_url: null,
  hotspots: { points: [] },
  metadata: { is_placeholder: true },
  bundle_price_kes: 1,
  compare_at_price_kes: null,
  status: "draft",
  items: [
    { product_id: "", label: "", position: 1, quantity: 1 },
    { product_id: "", label: "", position: 2, quantity: 1 },
  ],
})

const asForm = (look: Look): LookForm => ({
  ...look,
  items: look.items.map((item, index) => ({
    ...item,
    position: index + 1,
  })),
})

const LooksPage = () => {
  const queryClient = useQueryClient()
  const [workspaceTab, setWorkspaceTab] = useState<"looks" | "studio3d">("looks")
  const [selectedId, setSelectedId] = useState<string>()
  const [creating, setCreating] = useState(false)

  const looksQuery = useQuery({
    queryKey: ["luxe-admin-looks"],
    queryFn: () => sdk.client.fetch<LooksResponse>("/admin/looks"),
  })
  const productsQuery = useQuery({
    queryKey: ["luxe-admin-look-products"],
    queryFn: async () => {
      const { products } = await sdk.admin.product.list({
        limit: 100,
        fields: "id,title,handle,thumbnail,*options,*variants",
      })
      return products
    },
  })

  const looks = looksQuery.data?.looks ?? []

  useEffect(() => {
    if (!selectedId && !creating && looks.length > 0) {
      setSelectedId(looks[0].id)
    }
  }, [creating, looks, selectedId])

  const selectedLook = looks.find((look) => look.id === selectedId)
  const startCreating = () => {
    setWorkspaceTab("looks")
    setSelectedId(undefined)
    setCreating(true)
  }

  return (
    <Container className="divide-y p-0 pb-24 sm:pb-6">
      <LuxePageHeader
        title="Looks"
        description="Manage shoppable outfits, hero slides, and per-product 3D cloth & mannequin fit previews without technical edits."
        actions={
          workspaceTab === "looks" ? (
            <Button onClick={startCreating}>Create look</Button>
          ) : undefined
        }
      />

      <div className="flex flex-nowrap gap-2 overflow-x-auto bg-ui-bg-subtle/60 px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={() => setWorkspaceTab("looks")}
          className={`min-h-9 shrink-0 rounded-lg border px-3.5 text-xs font-medium transition-colors ${
            workspaceTab === "looks"
              ? "border-ui-border-strong bg-ui-bg-base text-ui-fg-base shadow-elevation-card-rest"
              : "border-ui-border-base bg-transparent text-ui-fg-subtle hover:bg-ui-bg-base"
          }`}
        >
          Shop the look &amp; hero slides
        </button>
        <button
          type="button"
          onClick={() => setWorkspaceTab("studio3d")}
          className={`min-h-9 shrink-0 rounded-lg border px-3.5 text-xs font-medium transition-colors ${
            workspaceTab === "studio3d"
              ? "border-ui-border-strong bg-ui-bg-base text-ui-fg-base shadow-elevation-card-rest"
              : "border-ui-border-base bg-transparent text-ui-fg-subtle hover:bg-ui-bg-base"
          }`}
        >
          360° Fit Studio
        </button>
      </div>

      {workspaceTab === "studio3d" ? (
        <Catalog3DStudio />
      ) : (
        <div className="grid gap-6 p-4 sm:p-6 xl:grid-cols-[minmax(15rem,0.7fr)_minmax(0,1.7fr)]">
        <section aria-label="Looks list" className="space-y-3">
          {looksQuery.isLoading && <p>Loading looks…</p>}
          {looksQuery.isError && (
            <p role="alert">Could not load looks: {looksQuery.error.message}</p>
          )}
          {looks.map((look, index) => (
            <div
              key={look.id}
              className="flex items-center gap-2 rounded-lg border border-ui-border-base p-3"
            >
              <button
                type="button"
                className="min-w-0 flex-1 text-left"
                aria-pressed={selectedId === look.id && !creating}
                onClick={() => {
                  setSelectedId(look.id)
                  setCreating(false)
                }}
              >
                <span className="block font-medium">{look.title}</span>
                <span className="block text-ui-fg-subtle">
                  {look.look_number} · KES{" "}
                  {look.bundle_price_kes.toLocaleString()}
                </span>
              </button>
              <Badge color={look.status === "published" ? "green" : "grey"}>
                {look.status}
              </Badge>
              <Button
                variant="secondary"
                size="small"
                aria-label={`Move ${look.title} up`}
                disabled={index === 0}
                onClick={() =>
                  void reorderLook(look, looks[index - 1], queryClient)
                }
              >
                ↑
              </Button>
              <Button
                variant="secondary"
                size="small"
                aria-label={`Move ${look.title} down`}
                disabled={index === looks.length - 1}
                onClick={() =>
                  void reorderLook(look, looks[index + 1], queryClient)
                }
              >
                ↓
              </Button>
            </div>
          ))}
          {!looksQuery.isLoading && looks.length === 0 && (
            <p>No looks yet. Create the first one to begin.</p>
          )}
        </section>

        {creating ? (
          <LookEditor
            key="new-look"
            products={productsQuery.data ?? []}
            look={emptyLook(
              `Look ${String(looks.length + 1).padStart(2, "0")}`,
            )}
            onSaved={(look) => {
              setSelectedId(look.id)
              setCreating(false)
            }}
          />
        ) : selectedLook ? (
          <LookEditor
            key={selectedLook.id}
            products={productsQuery.data ?? []}
            look={asForm(selectedLook)}
          />
        ) : (
          <div className="rounded-lg border border-dashed border-ui-border-base p-8 text-ui-fg-subtle">
            Select a look to edit it, or create a new look.
          </div>
        )}
        {productsQuery.isError && (
          <p role="alert" className="xl:col-start-2">
            Could not load products: {productsQuery.error.message}
          </p>
        )}
      </div>
      )}
    </Container>
  )
}

function LookEditor({
  look,
  products,
  onSaved,
}: {
  look: LookForm
  products: Product[]
  onSaved?: (look: Look) => void
}) {
  const queryClient = useQueryClient()
  const [form, setForm] = useState(look)
  const [initialItems] = useState(() =>
    look.items.map(({ product_id, label, position }) => ({
      product_id,
      label,
      position,
    })),
  )
  const [error, setError] = useState<string>()
  const [uploading, setUploading] = useState<string>()
  const [activeHotspotItem, setActiveHotspotItem] = useState(
    form.items[0]?.id ?? "",
  )
  const [draggingHotspot, setDraggingHotspot] = useState<number>()
  const itemsChanged =
    form.items.length !== initialItems.length ||
    form.items.some((item, index) => {
      const initialItem = initialItems[index]
      return (
        !initialItem ||
        item.product_id !== initialItem.product_id ||
        item.label !== initialItem.label ||
        index + 1 !== initialItem.position
      )
    })

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        ...form,
        items:
          form.id && !itemsChanged
            ? undefined
            : form.items.map((item, index) => ({
                product_id: item.product_id,
                label: item.label,
                position: index + 1,
                quantity: 1,
              })),
      }
      if (form.id) {
        const { look: saved } = await sdk.client.fetch<LookResponse>(
          `/admin/looks/${form.id}`,
          { method: "POST", body: payload },
        )
        return saved
      }
      const { look: saved } = await sdk.client.fetch<LookResponse>(
        "/admin/looks",
        { method: "POST", body: payload },
      )
      return saved
    },
    onSuccess: async (saved) => {
      setError(undefined)
      await queryClient.invalidateQueries({ queryKey: ["luxe-admin-looks"] })
      onSaved?.(saved)
    },
    onError: (cause: Error) => setError(cause.message),
  })

  const productForItem = (item: LookItem) =>
    products.find((product) => product.id === item.product_id)

  const setField = <K extends keyof LookForm>(key: K, value: LookForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const updateItem = (index: number, patch: Partial<LookItem>) => {
    setForm((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...patch } : item,
      ),
    }))
  }

  const uploadImage = async (
    file: File | undefined,
    field: "hero_image_url" | "cutout_image_url",
    kind: "hero" | "cutout",
  ) => {
    if (!file) return
    setUploading(kind)
    setError(undefined)
    try {
      const { files } = await sdk.admin.upload.create({ files: [file] })
      const url = files[0]?.url
      if (!url) throw new Error("The File Module returned no image URL.")
      setForm((current) => ({
        ...current,
        [field]: url,
        metadata: { ...(current.metadata ?? {}), is_placeholder: false },
      }))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Image upload failed.")
    } finally {
      setUploading(undefined)
    }
  }

  const uploadColorImage = async (
    file: File | undefined,
    colorName: string,
  ) => {
    if (!file) return
    setUploading(`color:${colorName}`)
    setError(undefined)
    try {
      const { files } = await sdk.admin.upload.create({ files: [file] })
      const url = files[0]?.url
      if (!url) throw new Error("The File Module returned no image URL.")
      setForm((current) => {
        const currentMeta = current.metadata ?? {}
        const currentColorImages =
          typeof currentMeta.color_images === "object" &&
          currentMeta.color_images !== null &&
          !Array.isArray(currentMeta.color_images)
            ? (currentMeta.color_images as Record<string, string>)
            : {}
        return {
          ...current,
          metadata: {
            ...currentMeta,
            is_placeholder: false,
            color_images: {
              ...currentColorImages,
              [colorName]: url,
            },
          },
        }
      })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Image upload failed.")
    } finally {
      setUploading(undefined)
    }
  }

  const removeColorImage = (colorName: string) => {
    setForm((current) => {
      const currentMeta = current.metadata ?? {}
      const currentColorImages =
        typeof currentMeta.color_images === "object" &&
        currentMeta.color_images !== null &&
        !Array.isArray(currentMeta.color_images)
          ? { ...(currentMeta.color_images as Record<string, string>) }
          : {}
      delete currentColorImages[colorName]
      return {
        ...current,
        metadata: {
          ...currentMeta,
          color_images: currentColorImages,
        },
      }
    })
  }

  const colorImagesMap =
    typeof form.metadata?.color_images === "object" &&
    form.metadata.color_images !== null &&
    !Array.isArray(form.metadata.color_images)
      ? (form.metadata.color_images as Record<string, string>)
      : {}

  const availableColors = Array.from(
    new Set([
      ...form.items.flatMap((item) => {
        const product = productForItem(item)
        const colorOption = product?.options?.find((option) =>
          /^(color|colour)$/i.test(option.title),
        )
        return colorOption?.values?.map((entry) => entry.value) ?? []
      }),
      ...Object.keys(colorImagesMap),
    ]),
  )

  const positionHotspot = (
    event: PointerEvent<HTMLDivElement>,
    index?: number,
  ) => {
    const imageBox = event.currentTarget.getBoundingClientRect()
    const x = Math.max(
      0,
      Math.min(100, ((event.clientX - imageBox.left) / imageBox.width) * 100),
    )
    const y = Math.max(
      0,
      Math.min(100, ((event.clientY - imageBox.top) / imageBox.height) * 100),
    )
    setForm((current) => {
      const points = [...current.hotspots.points]
      if (index === undefined) {
        if (!activeHotspotItem) return current
        const existing = points.findIndex(
          (point) => point.look_item_id === activeHotspotItem,
        )
        const nextPoint = { look_item_id: activeHotspotItem, x, y }
        if (existing >= 0) points[existing] = nextPoint
        else points.push(nextPoint)
      } else {
        points[index] = { ...points[index], x, y }
      }
      return { ...current, hotspots: { points } }
    })
  }

  const removeHotspot = (lookItemId: string) => {
    setForm((current) => ({
      ...current,
      hotspots: {
        points: current.hotspots.points.filter(
          (point) => point.look_item_id !== lookItemId,
        ),
      },
    }))
  }

  const isPlaceholder = form.metadata?.is_placeholder === true

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Heading level="h2">{form.id ? "Edit look" : "New look"}</Heading>
        {form.id && (
          <Button
            variant="secondary"
            onClick={() => {
              const status = form.status === "published" ? "draft" : "published"
              setField("status", status)
              setError(undefined)
              void sdk.client
                .fetch(`/admin/looks/${form.id}`, {
                  method: "POST",
                  body: { status },
                })
                .then(() =>
                  queryClient.invalidateQueries({
                    queryKey: ["luxe-admin-looks"],
                  }),
                )
                .catch((cause: Error) => {
                  setField("status", form.status)
                  setError(cause.message)
                })
            }}
          >
            {form.status === "published" ? "Unpublish" : "Publish"}
          </Button>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Look number">
          <Input
            value={form.look_number}
            onChange={(event) => setField("look_number", event.target.value)}
          />
        </Field>
        <Field label="Display order">
          <Input
            type="number"
            min="0"
            value={form.sort_order}
            onChange={(event) =>
              setField("sort_order", Number(event.target.value))
            }
          />
        </Field>
        <Field label="Title">
          <Input
            value={form.title}
            onChange={(event) => setField("title", event.target.value)}
          />
        </Field>
        <Field label="URL handle">
          <Input
            value={form.handle}
            onChange={(event) => setField("handle", event.target.value)}
          />
        </Field>
        <Field label="Subtitle">
          <Input
            value={form.subtitle ?? ""}
            onChange={(event) => setField("subtitle", event.target.value)}
          />
        </Field>
        <Field label="Status">
          <Select
            value={form.status}
            onValueChange={(value) =>
              setField("status", value as LookForm["status"])
            }
          >
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              <Select.Item value="draft">Draft</Select.Item>
              <Select.Item value="published">Published</Select.Item>
              <Select.Item value="archived">Archived</Select.Item>
            </Select.Content>
          </Select>
        </Field>
        <Field label="Bundle price (KES)">
          <Input
            type="number"
            min="1"
            value={form.bundle_price_kes}
            onChange={(event) =>
              setField("bundle_price_kes", Number(event.target.value))
            }
          />
        </Field>
        <Field label="Compare-at price (KES)">
          <Input
            type="number"
            min="1"
            value={form.compare_at_price_kes ?? ""}
            onChange={(event) =>
              setField(
                "compare_at_price_kes",
                event.target.value ? Number(event.target.value) : null,
              )
            }
          />
        </Field>
        <Field label="Description" className="md:col-span-2">
          <Textarea
            value={form.description ?? ""}
            onChange={(event) => setField("description", event.target.value)}
          />
        </Field>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <Heading level="h3">Look pieces</Heading>
          <Button
            variant="secondary"
            disabled={form.items.length >= 3}
            onClick={() =>
              setForm((current) => ({
                ...current,
                items: [
                  ...current.items,
                  {
                    product_id: "",
                    label: "",
                    position: current.items.length + 1,
                    quantity: 1,
                  },
                ],
              }))
            }
          >
            Add piece
          </Button>
        </div>
        {form.items.map((item, index) => (
          <div
            key={item.id ?? `new-item-${index}`}
            className="grid gap-3 rounded-lg border border-ui-border-base p-4 md:grid-cols-[1fr_1fr_auto]"
          >
            <Field label={`Piece ${index + 1} product`}>
              <Select
                value={item.product_id}
                onValueChange={(productId) => {
                  const product = products.find(
                    (entry) => entry.id === productId,
                  )
                  updateItem(index, {
                    product_id: productId,
                    label: product?.title ?? item.label,
                  })
                }}
              >
                <Select.Trigger>
                  <Select.Value placeholder="Choose a product" />
                </Select.Trigger>
                <Select.Content>
                  {products.map((product) => (
                    <Select.Item key={product.id} value={product.id}>
                      {product.title}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select>
            </Field>
            <Field label="Stage label">
              <Input
                value={item.label}
                onChange={(event) =>
                  updateItem(index, { label: event.target.value })
                }
              />
            </Field>
            <div className="flex items-end">
              <Button
                variant="secondary"
                disabled={form.items.length <= 2}
                onClick={() =>
                  setForm((current) => ({
                    ...current,
                    items: current.items
                      .filter((_, itemIndex) => itemIndex !== index)
                      .map((entry, itemIndex) => ({
                        ...entry,
                        position: itemIndex + 1,
                      })),
                  }))
                }
              >
                Remove
              </Button>
            </div>
            {productForItem(item) && (
              <p className="text-ui-fg-subtle md:col-span-3">
                Product options:{" "}
                {productForItem(item)
                  ?.options?.map((option) => option.title)
                  .join(", ") || "No options returned"}
              </p>
            )}
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <MediaField
          label="Hero image"
          url={form.hero_image_url}
          uploading={uploading === "hero"}
          placeholder={isPlaceholder}
          onUpload={(file) => void uploadImage(file, "hero_image_url", "hero")}
        />
        <MediaField
          label="Cutout image"
          url={form.cutout_image_url}
          uploading={uploading === "cutout"}
          placeholder={isPlaceholder}
          onUpload={(file) =>
            void uploadImage(file, "cutout_image_url", "cutout")
          }
        />
      </div>

      {availableColors.length > 0 && (
        <section className="space-y-3">
          <div>
            <Heading level="h3">Color-variant hero images</Heading>
            <p className="mt-1 text-ui-fg-subtle">
              Upload a hero image for each color so selecting a color on the
              storefront updates the look image live.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {availableColors.map((colorName) => {
              const colorUrl = colorImagesMap[colorName] ?? null
              return (
                <div
                  key={colorName}
                  className="space-y-2 rounded-lg border border-ui-border-base p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{colorName}</span>
                    {colorUrl && (
                      <Button
                        variant="secondary"
                        size="small"
                        onClick={() => removeColorImage(colorName)}
                      >
                        Clear
                      </Button>
                    )}
                  </div>
                  <MediaField
                    label={`${colorName} hero`}
                    url={colorUrl}
                    uploading={uploading === `color:${colorName}`}
                    placeholder={false}
                    onUpload={(file) => void uploadColorImage(file, colorName)}
                  />
                </div>
              )
            })}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <div>
          <Heading level="h3">Hotspots</Heading>
          <p className="mt-1 text-ui-fg-subtle">
            Select a piece, then click the hero image to place its marker. Drag
            an existing marker to adjust it.
          </p>
        </div>
        {form.hero_image_url ? (
          <>
            <Field label="Piece represented by the next click">
              <Select
                value={activeHotspotItem}
                onValueChange={setActiveHotspotItem}
              >
                <Select.Trigger>
                  <Select.Value placeholder="Choose a piece" />
                </Select.Trigger>
                <Select.Content>
                  {form.items
                    .filter((item) => item.id)
                    .map((item) => (
                      <Select.Item key={item.id} value={item.id!}>
                        {item.label}
                      </Select.Item>
                    ))}
                </Select.Content>
              </Select>
            </Field>
            <div
              className="relative max-w-2xl touch-none overflow-hidden rounded-lg border border-ui-border-base"
              onPointerDown={(event) => {
                const target = event.target as HTMLElement
                const index = target.dataset.hotspotIndex
                if (index !== undefined) {
                  setDraggingHotspot(Number(index))
                  event.currentTarget.setPointerCapture(event.pointerId)
                } else {
                  positionHotspot(event)
                }
              }}
              onPointerMove={(event) => {
                if (draggingHotspot !== undefined) {
                  positionHotspot(event, draggingHotspot)
                }
              }}
              onPointerUp={() => setDraggingHotspot(undefined)}
              onPointerCancel={() => setDraggingHotspot(undefined)}
            >
              <img
                src={form.hero_image_url}
                alt={`${form.title || "Look"} hero preview`}
                className="block h-auto w-full"
              />
              {form.hotspots.points.map((point, index) => (
                <button
                  key={point.look_item_id}
                  type="button"
                  data-hotspot-index={index}
                  aria-label={`Hotspot for ${
                    form.items.find((item) => item.id === point.look_item_id)
                      ?.label ?? "look piece"
                  }`}
                  className="absolute size-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-ui-fg-base text-xs font-semibold text-ui-bg-base shadow"
                  style={{ left: `${point.x}%`, top: `${point.y}%` }}
                >
                  {index + 1}
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="rounded-lg border border-dashed border-ui-border-base p-4 text-ui-fg-subtle">
            This look uses the composed flat-lay preview. Its hotspot positions
            are derived from the piece layout; upload a hero image to place
            custom hotspots.
          </div>
        )}
        {form.hotspots.points.map((point, index) => (
          <div
            key={point.look_item_id}
            className="flex items-center justify-between rounded-md border border-ui-border-base px-3 py-2"
          >
            <span>
              {form.items.find((item) => item.id === point.look_item_id)
                ?.label ?? "Piece"}{" "}
              · {point.x.toFixed(1)}%, {point.y.toFixed(1)}%
            </span>
            <Button
              variant="secondary"
              size="small"
              onClick={() => removeHotspot(point.look_item_id)}
            >
              Remove
            </Button>
          </div>
        ))}
      </section>

      {isPlaceholder && (
        <p className="text-ui-fg-subtle" role="status">
          Placeholder image state is active. The look is marked as a placeholder
          until a hero image is uploaded.
        </p>
      )}
      {error && <p role="alert">Could not save this look: {error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          isLoading={saveMutation.isPending || Boolean(uploading)}
          disabled={saveMutation.isPending || Boolean(uploading)}
          onClick={() => void saveMutation.mutateAsync()}
        >
          Save look
        </Button>
        {form.id && (
          <span className="text-ui-fg-subtle">
            Save after moving hotspots to publish their new positions.
          </span>
        )}
      </div>
    </section>
  )
}

function Field({
  label,
  className,
  children,
}: {
  label: string
  className?: string
  children: ReactNode
}) {
  const id = `field-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`
  return (
    <div className={className}>
      <Label htmlFor={id} className="mb-1.5 block">
        {label}
      </Label>
      <div id={id}>{children}</div>
    </div>
  )
}

function MediaField({
  label,
  url,
  uploading,
  placeholder,
  onUpload,
}: {
  label: string
  url: string | null
  uploading: boolean
  placeholder: boolean
  onUpload: (file: File | undefined) => void
}) {
  const mediaQuery = useQuery({
    queryKey: ["luxe-admin-media-status", url],
    queryFn: () =>
      sdk.client.fetch<{
        assets: {
          id: string
          original_url: string
          status: "queued" | "processing" | "ready" | "failed"
          error: string | null
        }[]
      }>("/admin/media-assets"),
    enabled: Boolean(url),
    refetchInterval: (query) =>
      query.state.data?.assets.some(
        (asset) =>
          asset.original_url === url &&
          ["queued", "processing"].includes(asset.status),
      )
        ? 2000
        : false,
  })
  const asset = mediaQuery.data?.assets.find(
    (candidate) => candidate.original_url === url,
  )
  const retryMutation = useMutation({
    mutationFn: () =>
      sdk.client.fetch(`/admin/media-assets/${asset?.id}`, {
        method: "POST",
      }),
    onSuccess: async () => {
      await mediaQuery.refetch()
    },
  })

  return (
    <div className="space-y-3 rounded-lg border border-ui-border-base p-4">
      <div className="flex items-center justify-between gap-3">
        <Heading level="h3">{label}</Heading>
        {placeholder && <Badge color="orange">Placeholder</Badge>}
      </div>
      {url && (
        <img
          src={url}
          alt={`${label} preview`}
          className="max-h-72 w-full rounded-md object-contain"
        />
      )}
      <Label className="block">
        <span className="sr-only">Upload {label.toLowerCase()}</span>
        <Input
          type="file"
          accept="image/*"
          disabled={uploading}
          onChange={(event) => {
            onUpload(event.currentTarget.files?.[0])
            event.currentTarget.value = ""
          }}
        />
      </Label>
      {uploading && (
        <p role="status">Uploading and queuing image processing…</p>
      )}
      {asset && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p role="status">Image processing: {asset.status}.</p>
          {asset.status === "failed" && (
            <Button
              variant="secondary"
              size="small"
              isLoading={retryMutation.isPending}
              disabled={retryMutation.isPending}
              onClick={() => void retryMutation.mutateAsync()}
            >
              Retry processing
            </Button>
          )}
        </div>
      )}
      {asset?.status === "failed" && asset.error && (
        <p role="alert">Image processing failed: {asset.error}</p>
      )}
      {mediaQuery.isError && (
        <p role="alert">
          Image processing status is unavailable: {mediaQuery.error.message}
        </p>
      )}
      {retryMutation.isError && (
        <p role="alert">
          Could not retry image processing: {retryMutation.error.message}
        </p>
      )}
      {!url && !placeholder && (
        <p className="text-ui-fg-subtle">No image uploaded yet.</p>
      )}
    </div>
  )
}

async function reorderLook(
  current: Look,
  neighbour: Look | undefined,
  queryClient: ReturnType<typeof useQueryClient>,
) {
  if (!neighbour) return
  await Promise.all([
    sdk.client.fetch(`/admin/looks/${current.id}`, {
      method: "POST",
      body: { sort_order: neighbour.sort_order },
    }),
    sdk.client.fetch(`/admin/looks/${neighbour.id}`, {
      method: "POST",
      body: { sort_order: current.sort_order },
    }),
  ])
  await queryClient.invalidateQueries({ queryKey: ["luxe-admin-looks"] })
}

type Catalog3dProduct = {
  id: string
  title: string
  handle: string
  thumbnail: string | null
  options: { id: string; title: string; values: string[] }[]
  garment_3d: Garment3dConfig
  fit_preview_assets?: {
    colorSlug: string
    skinToneSlug: string
    framesReady: boolean
  }[]
}

function Catalog3DStudio() {
  const queryClient = useQueryClient()
  const [selectedProductId, setSelectedProductId] = useState<string>("")
  const [previewColor, setPreviewColor] = useState<string>("")
  const [uploadSkinTone, setUploadSkinTone] = useState<string>("Warm Brown")
  const [draft, setDraft] = useState<Garment3dConfig | null>(null)
  const [savedNotice, setSavedNotice] = useState<string | null>(null)

  const catalogQuery = useQuery({
    queryKey: ["luxe-admin-catalog-3d"],
    queryFn: () =>
      sdk.client.fetch<{ products: Catalog3dProduct[] }>("/admin/catalog-3d"),
  })

  const products = catalogQuery.data?.products ?? []
  const selectedProduct =
    products.find((p) => p.id === selectedProductId) ?? products[0] ?? null
  const activeConfig = draft ?? selectedProduct?.garment_3d ?? null
  const colorValues =
    selectedProduct?.options.find((opt) =>
      /^(color|colour|shade)$/i.test(opt.title),
    )?.values ?? ["Black"]
  const activeColor = previewColor || colorValues[0] || "Black"

  const selectProduct = (product: Catalog3dProduct) => {
    setSelectedProductId(product.id)
    setDraft(product.garment_3d)
    const firstColor =
      product.options.find((opt) => /^(color|colour|shade)$/i.test(opt.title))
        ?.values[0] ?? "Black"
    setPreviewColor(firstColor)
    setSavedNotice(null)
  }

  const saveMutation = useMutation({
    mutationFn: (payload: { id: string; config: Garment3dConfig }) =>
      sdk.client.fetch(`/admin/catalog-3d/${encodeURIComponent(payload.id)}`, {
        method: "PATCH",
        body: payload.config,
      }),
    onSuccess: async () => {
      setSavedNotice("Saved 3D garment settings to storefront.")
      await queryClient.invalidateQueries({ queryKey: ["luxe-admin-catalog-3d"] })
    },
  })

  const uploadMutation = useMutation({
    mutationFn: (payload: {
      id: string
      color: string
      skin_tone: string
      sheet_data_url: string
    }) =>
      sdk.client.fetch(`/admin/catalog-3d/${encodeURIComponent(payload.id)}/frames`, {
        method: "POST",
        body: {
          color: payload.color,
          skin_tone: payload.skin_tone,
          sheet_data_url: payload.sheet_data_url,
        },
      }),
    onSuccess: async () => {
      setSavedNotice("Sliced 8-angle studio turntable and updated storefront manifest.")
      await queryClient.invalidateQueries({ queryKey: ["luxe-admin-catalog-3d"] })
    },
  })

  const handleSheetUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file || !selectedProduct) return
    const reader = new FileReader()
    reader.onload = () => {
      const sheet_data_url = typeof reader.result === "string" ? reader.result : ""
      if (!sheet_data_url) return
      uploadMutation.mutate({
        id: selectedProduct.id,
        color: activeColor,
        skin_tone: uploadSkinTone,
        sheet_data_url,
      })
    }
    reader.readAsDataURL(file)
  }

  if (catalogQuery.isLoading) {
    return <p className="p-6 text-sm text-ui-fg-subtle">Loading 3D studio…</p>
  }
  if (catalogQuery.isError) {
    return (
      <p className="p-6 text-sm text-ui-fg-error" role="alert">
        Could not load 3D studio: {catalogQuery.error.message}
      </p>
    )
  }

  return (
    <div className="grid gap-6 p-4 sm:p-6 xl:grid-cols-[minmax(15rem,0.75fr)_minmax(0,1.65fr)]">
      <section aria-label="Products 3D configuration list" className="space-y-2">
        <p className="text-xs font-medium text-ui-fg-subtle">
          Pick any product to test and adjust its 3D mannequin framing, fabric finish, and colour hex swatches.
        </p>
        <div className="max-h-[480px] space-y-2 overflow-y-auto pr-1">
          {products.map((product) => {
            const active = selectedProduct?.id === product.id
            return (
              <button
                key={product.id}
                type="button"
                onClick={() => selectProduct(product)}
                className={`flex w-full items-center justify-between gap-2 rounded-lg border p-3 text-left transition-colors ${
                  active
                    ? "border-ui-border-interactive bg-ui-bg-subtle"
                    : "border-ui-border-base hover:bg-ui-bg-subtle/60"
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{product.title}</p>
                  <p className="text-xs text-ui-fg-subtle">
                    {product.garment_3d.fit_silhouette.replace(/_/g, " ")} ·{" "}
                    {product.fit_preview_assets?.length ?? 0} 360° seq
                  </p>
                </div>
                <Badge color={product.garment_3d.enabled ? "green" : "grey"}>
                  {product.fit_preview_assets?.length ? "360° Live" : product.garment_3d.enabled ? "Fallback" : "Off"}
                </Badge>
              </button>
            )
          })}
        </div>
      </section>

      {selectedProduct && activeConfig ? (
        <section className="space-y-5 rounded-xl border border-ui-border-base p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <Heading level="h2">{selectedProduct.title}</Heading>
              <p className="text-xs text-ui-fg-subtle">
                Changes sync directly to product pages and Try This Look bundles.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                checked={activeConfig.enabled}
                onCheckedChange={(enabled) =>
                  setDraft({ ...activeConfig, enabled })
                }
              />
              <Label>Enable 360° Fit Preview</Label>
            </div>
          </div>

          <AdminMannequin3DPreview
            productId={selectedProduct.id}
            coverage={activeConfig.coverage}
            fitSilhouette={activeConfig.fit_silhouette}
            colorName={activeColor}
            colorHex={resolveColorHex(
              activeColor,
              activeConfig.color_overrides,
            )}
            fallbackThumbnail={selectedProduct.thumbnail}
            sequences={selectedProduct.fit_preview_assets ?? []}
          />

          <div className="space-y-2 rounded-lg border border-ui-border-base bg-ui-bg-subtle/40 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium">
                Upload 4×2 8-angle studio contact sheet ({activeColor})
              </p>
              <Badge color={selectedProduct.fit_preview_assets?.length ? "green" : activeConfig.fit_silhouette === "seamless_bra" || activeConfig.fit_silhouette === "seamless_brief" ? "blue" : "grey"}>
                {selectedProduct.fit_preview_assets?.length
                  ? "Real 360° variant"
                  : activeConfig.fit_silhouette === "seamless_bra" || activeConfig.fit_silhouette === "seamless_brief"
                    ? "Neutral grey silhouette shell"
                    : activeConfig.fit_silhouette === "none"
                      ? "Non-wearable (hidden)"
                      : "Strict studio gallery fallback"}
              </Badge>
            </div>
            <p className="text-[11px] text-ui-fg-subtle">
              Studio spec: 4×2 grid (`0°..315°`), 85mm focal length, unbroken torso on `#19120F` backdrop
              {activeConfig.fit_silhouette === "seamless_bra" || activeConfig.fit_silhouette === "seamless_brief"
                ? ", or `#E2E2E2` neutral grey for automatic solid swatch tinting."
                : "."}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Select value={uploadSkinTone} onValueChange={setUploadSkinTone}>
                <Select.Trigger className="w-40">
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  <Select.Item value="Warm Brown">Warm Brown</Select.Item>
                  <Select.Item value="Deep">Deep</Select.Item>
                  <Select.Item value="Tan">Tan</Select.Item>
                  <Select.Item value="Fair">Fair</Select.Item>
                </Select.Content>
              </Select>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleSheetUpload}
                className="text-xs text-ui-fg-subtle file:mr-2 file:rounded-md file:border file:border-ui-border-base file:bg-ui-bg-base file:px-3 file:py-1 file:text-xs file:font-medium"
              />
              {uploadMutation.isPending && (
                <span className="text-xs text-ui-fg-subtle">Slicing frames…</span>
              )}
              {uploadMutation.isError && (
                <span className="text-xs text-ui-fg-error" role="alert">
                  {uploadMutation.error.message}
                </span>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label>Fit silhouette (strict cut)</Label>
              <Select
                value={activeConfig.fit_silhouette}
                onValueChange={(value) =>
                  setDraft({
                    ...activeConfig,
                    fit_silhouette: value as Garment3dConfig["fit_silhouette"],
                  })
                }
              >
                <Select.Trigger>
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  {FIT_SILHOUETTES.map((sil) => (
                    <Select.Item key={sil} value={sil}>
                      {sil.replace(/_/g, " ")}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Mannequin framing</Label>
              <Select
                value={activeConfig.coverage}
                onValueChange={(value) =>
                  setDraft({
                    ...activeConfig,
                    coverage: value as Garment3dConfig["coverage"],
                  })
                }
              >
                <Select.Trigger>
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  {GARMENT_3D_COVERAGES.map((cov) => (
                    <Select.Item key={cov} value={cov}>
                      {cov === "upper_half" || cov === "upper_only"
                        ? "Upper only (Bra / Top)"
                        : cov === "lower_half" || cov === "lower_only"
                          ? "Lower only (Panty / Shorts)"
                          : "Full set (Excludes legs)"}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Garment silhouette</Label>
              <Select
                value={activeConfig.garment_type}
                onValueChange={(value) =>
                  setDraft({
                    ...activeConfig,
                    garment_type: value as Garment3dConfig["garment_type"],
                  })
                }
              >
                <Select.Trigger>
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  {GARMENT_3D_TYPES.map((type) => (
                    <Select.Item key={type} value={type}>
                      {type.replace(/_/g, " ")}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Cloth shader / weave</Label>
              <Select
                value={activeConfig.fabric}
                onValueChange={(value) =>
                  setDraft({
                    ...activeConfig,
                    fabric: value as Garment3dConfig["fabric"],
                  })
                }
              >
                <Select.Trigger>
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  {GARMENT_3D_FABRICS.map((fab) => (
                    <Select.Item key={fab} value={fab}>
                      {fab.replace(/_/g, " ")}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Test &amp; customize colour hex codes</Label>
            <div className="flex flex-wrap gap-2">
              {colorValues.map((color) => {
                const hex = resolveColorHex(color, activeConfig.color_overrides)
                return (
                  <div
                    key={color}
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 ${
                      activeColor === color
                        ? "border-ui-border-interactive bg-ui-bg-subtle"
                        : "border-ui-border-base"
                    }`}
                  >
                    <input
                      type="color"
                      aria-label={`${color} hex colour`}
                      value={hex}
                      onChange={(event) =>
                        setDraft({
                          ...activeConfig,
                          color_overrides: {
                            ...activeConfig.color_overrides,
                            [color]: event.target.value,
                          },
                        })
                      }
                      className="size-6 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                    <button
                      type="button"
                      onClick={() => setPreviewColor(color)}
                      className="text-xs font-medium"
                    >
                      {color}
                    </button>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              isLoading={saveMutation.isPending}
              onClick={() =>
                saveMutation.mutate({
                  id: selectedProduct.id,
                  config: activeConfig,
                })
              }
            >
              Save 3D garment setup
            </Button>
            {savedNotice && (
              <p className="text-xs text-ui-fg-subtle">{savedNotice}</p>
            )}
            {saveMutation.isError && (
              <p className="text-xs text-ui-fg-error" role="alert">
                {saveMutation.error.message}
              </p>
            )}
          </div>
        </section>
      ) : null}
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Catalog, looks & 3D",
  rank: 3,
})

export default LooksPage
