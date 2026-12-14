import { describe, expect, it } from "vitest"
import { scanFitPreviewAssets } from "../src/lib/luxe-fit-preview-fs"
import {
  Garment3dConfigSchema,
  resolveColorHex,
  resolveProductGarment3d,
  slugifyFitSegment,
  toFitPreviewCategory,
} from "../src/lib/luxe-garment-3d"
import { buildFitPreviewPromptSpec } from "../src/lib/fit-preview-asset-pipeline"
import { permissionForAdminRequest } from "../src/modules/luxe-admin-access/route-policy"

describe("luxe garment 3D configuration & RBAC", () => {
  it("infers half-body coverage for bras and panties, and full_set for pajama sets", () => {
    const bra = resolveProductGarment3d({
      title: "Cloud Seamless Wireless Bra",
      handle: "cloud-wireless-tshirt-bra",
      categories: [{ handle: "bras", name: "Bras" }],
    })
    expect(bra.coverage).toBe("upper_half")
    expect(toFitPreviewCategory(bra.coverage)).toBe("upper_only")
    expect(bra.garment_type).toBe("bra")

    const panty = resolveProductGarment3d({
      title: "Second-Skin Seamless Panties",
      handle: "seamless-everyday-panties",
      categories: [{ handle: "panties", name: "Panties" }],
    })
    expect(panty.coverage).toBe("lower_half")
    expect(toFitPreviewCategory(panty.coverage)).toBe("lower_only")
    expect(panty.garment_type).toBe("panty")
    expect(panty.fabric).toBe("seamless_matte")

    const tartan = resolveProductGarment3d({
      title: "Festive Tartan Christmas Pajamas",
      handle: "christmas-tartan-pajamas",
      categories: [{ handle: "sleepwear", name: "Sleepwear" }],
    })
    expect(tartan.coverage).toBe("full_set")
    expect(toFitPreviewCategory(tartan.coverage)).toBe("full_set")
    expect(tartan.garment_type).toBe("pajama_set")
    expect(tartan.fabric).toBe("flannel_tartan")
    expect(tartan.fit_silhouette).toBe("pajama_set")
    expect(bra.fit_silhouette).toBe("seamless_bra")
    expect(panty.fit_silhouette).toBe("seamless_brief")
  })

  it("enforces distinct fit_silhouette enums across all catalog cuts and excludes non-wearables", () => {
    expect(
      resolveProductGarment3d({ title: "Seamless Thongs", handle: "seamless-thongs" }).fit_silhouette,
    ).toBe("thong")
    expect(
      resolveProductGarment3d({ title: "Delicate Lace G-String", handle: "delicate-lace-gstring" }).fit_silhouette,
    ).toBe("g_string")
    expect(
      resolveProductGarment3d({ title: "Sexy Lace Bikini Panties", handle: "sexy-lace-bikini-panties" }).fit_silhouette,
    ).toBe("lace_bikini")
    expect(
      resolveProductGarment3d({ title: "Ribbed Modal Boy Shorts", handle: "ribbed-modal-boy-shorts" }).fit_silhouette,
    ).toBe("boyshort")
    expect(
      resolveProductGarment3d({ title: "Lounge Boxer Shorts", handle: "lounge-boxer-shorts" }).fit_silhouette,
    ).toBe("boxer_short")
    expect(
      resolveProductGarment3d({ title: "Scalloped Lace Bralette", handle: "scalloped-lace-bralette" }).fit_silhouette,
    ).toBe("bralette")
    expect(
      resolveProductGarment3d({ title: "Lift Boob Tape Kit", handle: "lift-boob-tape-kit" }).fit_silhouette,
    ).toBe("boob_tape")

    const comfortBox = resolveProductGarment3d({
      title: "Period Care Comfort Box",
      handle: "period-care-comfort-box",
    })
    expect(comfortBox.fit_silhouette).toBe("none")
    expect(comfortBox.enabled).toBe(false)

    const nightBox = resolveProductGarment3d({
      title: "Satin & Lace Night-In Package",
      handle: "luxury-night-in-gift-box",
    })
    expect(nightBox.fit_silhouette).toBe("none")
    expect(nightBox.enabled).toBe(false)

    const neutralSpec = buildFitPreviewPromptSpec({
      title: "Seamless Thongs",
      fitSilhouette: "thong",
      color: "Black",
    })
    expect(neutralSpec.mode).toBe("neutral_silhouette_template")
    expect(neutralSpec.targetDirectory).toBe("/fit-preview/silhouettes/thong/m/")

    const variantSpec = buildFitPreviewPromptSpec({
      title: "Festive Tartan Christmas Pajamas",
      fitSilhouette: "pajama_set",
      color: "Crimson Tartan",
      fabric: "flannel_tartan",
    })
    expect(variantSpec.mode).toBe("variant_studio_shoot")
    expect(variantSpec.targetDirectory).toContain("/fit-preview/variants/")

    const nonWearableSpec = buildFitPreviewPromptSpec({
      title: "Period Care Comfort Box",
      fitSilhouette: "none",
      color: "Default",
    })
    expect(nonWearableSpec.mode).toBe("none")
  })

  it("respects stored garment_3d metadata overrides and scans live studio turntable sequences", () => {
    const parsed = Garment3dConfigSchema.parse({
      enabled: true,
      coverage: "full_set",
      garment_type: "robe_set",
      fabric: "satin_sheen",
      color_overrides: { Champagne: "#F2DEC2" },
    })

    const resolved = resolveProductGarment3d({
      title: "Luxury Night-In Package",
      metadata: { garment_3d: parsed },
    })
    expect(resolved.coverage).toBe("full_set")
    expect(resolved.garment_type).toBe("robe_set")
    expect(resolved.fabric).toBe("satin_sheen")
    expect(resolveColorHex("Champagne", resolved.color_overrides)).toBe("#F2DEC2")
    expect(resolveColorHex("Caramel")).toBe("#B47548")
    expect(slugifyFitSegment("Warm Brown")).toBe("warm-brown")

    const braSequences = scanFitPreviewAssets("prod_01M8F5A6T6FBKB8Q485GBXK3B5")
    expect(braSequences.length).toBeGreaterThanOrEqual(1)
    expect(braSequences[0].framesReady).toBe(true)
    expect(braSequences[0].frameUrls).toHaveLength(8)
  })

  it("guards /admin/catalog-3d routes including turntable frames with product permissions", () => {
    expect(permissionForAdminRequest("GET", "/admin/catalog-3d")).toBe("product:read")
    expect(permissionForAdminRequest("PATCH", "/admin/catalog-3d/prod_1")).toBe("product:update")
    expect(permissionForAdminRequest("POST", "/admin/catalog-3d/prod_1")).toBe("product:update")
    expect(permissionForAdminRequest("GET", "/admin/catalog-3d/prod_1/frames")).toBe("product:read")
    expect(permissionForAdminRequest("POST", "/admin/catalog-3d/prod_1/frames")).toBe("product:update")
  })
})

