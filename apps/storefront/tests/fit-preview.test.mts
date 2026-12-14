import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  getOpticalZoomForCategory,
  hasVerified360FitAssets,
  inferBodySizeFromSelections,
  normalizeSkinTone,
  resolveStrictFitPreviewSource,
  slugifyFitSegment,
  toFitPreviewCategory,
  type UnifiedManifestClient,
} from "../src/lib/3d/garment-config.ts"

const TEST_MANIFEST: UnifiedManifestClient = {
  silhouettes: {
    seamless_set: {
      sizeTiers: ["xs-s", "m", "l-xl", "xxl"],
      hasUpperMask: true,
      hasLowerMask: true,
      frameCount: 8,
    },
    boyshort: {
      sizeTiers: ["xs-s", "m", "l-xl", "xxl"],
      hasUpperMask: false,
      hasLowerMask: true,
      frameCount: 8,
    },
    pajama_set: {
      sizeTiers: ["xs-s", "m", "l-xl", "xxl"],
      hasUpperMask: true,
      hasLowerMask: false,
      frameCount: 8,
    },
  },
  variants: {
    "christmas-tartan-pajamas": {
      "crimson-tartan": {
        sizeTiers: ["xs-s", "m", "l-xl", "xxl"],
        frameCount: 8,
      },
    },
  },
  legacyAssets: {},
}

describe("photorealistic 360 fit preview resolution", () => {
  it("normalizes categories and skin tones across legacy and canonical tokens", () => {
    assert.equal(toFitPreviewCategory("upper_half"), "upper_only")
    assert.equal(toFitPreviewCategory("upper_only"), "upper_only")
    assert.equal(toFitPreviewCategory("lower_half"), "lower_only")
    assert.equal(toFitPreviewCategory("lower_only"), "lower_only")
    assert.equal(toFitPreviewCategory("full_set"), "full_set")

    assert.equal(normalizeSkinTone("cocoa"), "Warm Brown")
    assert.equal(normalizeSkinTone("espresso"), "Deep")
    assert.equal(normalizeSkinTone("caramel"), "Tan")
    assert.equal(normalizeSkinTone("honey"), "Fair")
    assert.equal(slugifyFitSegment("Warm Brown"), "warm-brown")
  })

  it("resolves unbroken neutral-grey seamless_set silhouettes for solid seamless items and sets", () => {
    const braRes = resolveStrictFitPreviewSource({
      productId: "prod_bra",
      productSlug: "cloud-wireless-tshirt-bra",
      fitSilhouette: "seamless_bra",
      fabric: "seamless_matte",
      category: "upper_only",
      selectedColor: "Caramel",
      selectedSizeTier: "xs-s",
      v2Manifest: TEST_MANIFEST,
    })
    assert.equal(braRes.mode, "neutral_silhouette")
    if (braRes.mode === "neutral_silhouette") {
      assert.equal(braRes.silhouetteId, "seamless_set")
      assert.equal(braRes.sizeTier, "xs-s")
      assert.equal(braRes.isFullTorso, true)
      assert.equal(
        braRes.baseFrames[0],
        "/fit-preview/silhouettes/seamless_set/xs-s/frame_00.webp",
      )
    }

    const mixMatchSet = resolveStrictFitPreviewSource({
      productId: "prod_bra",
      productSlug: "cloud-wireless-tshirt-bra",
      fitSilhouette: "lingerie_set",
      category: "full_set",
      selectedColor: "Caramel",
      selectedSizeTier: "l-xl",
      pieces: [
        {
          label: "Bra",
          fitSilhouette: "seamless_bra",
          colorName: "Caramel",
          colorHex: "#B47548",
        },
        {
          label: "Panties",
          fitSilhouette: "seamless_brief",
          colorName: "Black",
          colorHex: "#171618",
        },
      ],
      v2Manifest: TEST_MANIFEST,
    })
    assert.equal(mixMatchSet.mode, "neutral_silhouette")
    if (mixMatchSet.mode === "neutral_silhouette") {
      assert.equal(mixMatchSet.sizeTier, "l-xl")
      assert.equal(mixMatchSet.isFullTorso, true)
    }
  })

  it("strictly enforces silhouette matching: boyshort & tartan variant use 360°, while unverified cuts never swap onto seamless shells", () => {
    const boyshortRes = resolveStrictFitPreviewSource({
      productId: "prod_boyshort",
      productSlug: "ribbed-modal-boy-shorts",
      fitSilhouette: "boyshort",
      fabric: "cotton_rib",
      category: "lower_only",
      selectedColor: "Ivory",
      selectedSizeTier: "m",
      v2Manifest: TEST_MANIFEST,
    })
    assert.equal(boyshortRes.mode, "neutral_silhouette")
    if (boyshortRes.mode === "neutral_silhouette") {
      assert.equal(boyshortRes.silhouetteId, "boyshort")
      assert.equal(boyshortRes.isFullTorso, false)
      assert.equal(
        boyshortRes.baseFrames[0],
        "/fit-preview/silhouettes/boyshort/m/frame_00.webp",
      )
    }

    assert.equal(
      hasVerified360FitAssets({
        productId: "prod_boyshort",
        fitSilhouette: "boyshort",
        category: "lower_only",
        selectedColor: "Black",
        v2Manifest: TEST_MANIFEST,
      }),
      true,
    )

    for (const silhouette of [
      "thong",
      "g_string",
      "lace_bikini",
      "bralette",
      "boob_tape",
      "none",
    ] as const) {
      const input = {
        productId: `prod_${silhouette}`,
        fitSilhouette: silhouette,
        category: (silhouette === "bralette" ? "upper_only" : "lower_only") as
          | "upper_only"
          | "lower_only",
        selectedColor: "Black",
        v2Manifest: TEST_MANIFEST,
      }
      assert.equal(
        resolveStrictFitPreviewSource(input).mode,
        "gallery",
        `Expected ${silhouette} without verified template in manifest to fall back to gallery`,
      )
      assert.equal(hasVerified360FitAssets(input), false)
    }

    // All 4 newly built silhouettes resolve cleanly when present in manifest
    const fullManifest: UnifiedManifestClient = {
      ...TEST_MANIFEST,
      silhouettes: {
        ...TEST_MANIFEST.silhouettes,
        lace_set: { sizeTiers: ["xs-s", "m", "l-xl", "xxl"], hasUpperMask: true, hasLowerMask: true, frameCount: 8 },
        thong: { sizeTiers: ["xs-s", "m", "l-xl", "xxl"], hasUpperMask: false, hasLowerMask: true, frameCount: 8 },
        g_string: { sizeTiers: ["xs-s", "m", "l-xl", "xxl"], hasUpperMask: false, hasLowerMask: true, frameCount: 8 },
        boob_tape: { sizeTiers: ["xs-s", "m", "l-xl", "xxl"], hasUpperMask: true, hasLowerMask: false, frameCount: 8 },
        boxer_short: { sizeTiers: ["xs-s", "m", "l-xl", "xxl"], hasUpperMask: false, hasLowerMask: true, frameCount: 8 },
      },
    }
    for (const [silhouette, expectedSil, cat] of [
      ["boxer_short", "boxer_short", "lower_only"],
      ["thong", "thong", "lower_only"],
      ["g_string", "g_string", "lower_only"],
      ["boob_tape", "boob_tape", "upper_only"],
      ["bralette", "lace_set", "upper_only"],
      ["lace_bikini", "lace_set", "lower_only"],
    ] as const) {
      const res = resolveStrictFitPreviewSource({
        productId: `prod_${silhouette}`,
        fitSilhouette: silhouette,
        category: cat,
        selectedColor: silhouette === "boob_tape" ? "Caramel" : "Burgundy",
        v2Manifest: fullManifest,
      })
      assert.equal(res.mode, "neutral_silhouette")
      if (res.mode === "neutral_silhouette") {
        assert.equal(res.silhouetteId, expectedSil)
      }
    }

    // Solid satin pajama set resolves to neutral pajama_set 360° silhouette
    const satinPajamaRes = resolveStrictFitPreviewSource({
      productId: "prod_satin_pajama",
      productSlug: "champagne-satin-pajamas",
      fitSilhouette: "pajama_set",
      fabric: "satin_sheen",
      category: "full_set",
      selectedColor: "Champagne",
      selectedSizeTier: "m",
      v2Manifest: TEST_MANIFEST,
    })
    assert.equal(satinPajamaRes.mode, "neutral_silhouette")
    if (satinPajamaRes.mode === "neutral_silhouette") {
      assert.equal(satinPajamaRes.silhouetteId, "pajama_set")
      assert.equal(satinPajamaRes.isFullTorso, true)
      assert.equal(
        satinPajamaRes.baseFrames[0],
        "/fit-preview/silhouettes/pajama_set/m/frame_00.webp",
      )
    }

    // Verified bespoke variant shoot resolves when registered in manifest
    const verifiedVariant = resolveStrictFitPreviewSource({
      productId: "prod_pajama",
      productSlug: "christmas-tartan-pajamas",
      fitSilhouette: "pajama_set",
      fabric: "flannel_tartan",
      category: "full_set",
      selectedColor: "Crimson Tartan",
      selectedSizeTier: "m",
      v2Manifest: TEST_MANIFEST,
    })
    assert.equal(verifiedVariant.mode, "variant_turntable")
    if (verifiedVariant.mode === "variant_turntable") {
      assert.equal(
        verifiedVariant.frames[0],
        "/fit-preview/variants/christmas-tartan-pajamas/crimson-tartan/m/frame_00.webp",
      )
    }

    // Unverified colorway falls back cleanly to gallery
    const unverifiedVariant = resolveStrictFitPreviewSource({
      productId: "prod_pajama",
      productSlug: "christmas-tartan-pajamas",
      fitSilhouette: "pajama_set",
      fabric: "flannel_tartan",
      category: "full_set",
      selectedColor: "Forest Tartan",
      v2Manifest: TEST_MANIFEST,
    })
    assert.equal(unverifiedVariant.mode, "gallery")

    // When lace_set silhouette is present in manifest, Look 02 lace set resolves to neutral_silhouette
    const manifestWithLace: UnifiedManifestClient = {
      ...TEST_MANIFEST,
      silhouettes: {
        ...TEST_MANIFEST.silhouettes,
        lace_set: {
          sizeTiers: ["xs-s", "m", "l-xl", "xxl"],
          hasUpperMask: true,
          hasLowerMask: true,
          frameCount: 8,
        },
      },
    }
    const laceLookRes = resolveStrictFitPreviewSource({
      productId: "prod_bralette",
      fitSilhouette: "lingerie_set",
      category: "full_set",
      selectedColor: "Burgundy",
      pieces: [
        {
          label: "Bralette",
          fitSilhouette: "bralette",
          fabric: "floral_lace",
          colorName: "Burgundy",
          colorHex: "#632030",
        },
        {
          label: "Bikini",
          fitSilhouette: "lace_bikini",
          fabric: "floral_lace",
          colorName: "Black",
          colorHex: "#171618",
        },
      ],
      v2Manifest: manifestWithLace,
    })
    assert.equal(laceLookRes.mode, "neutral_silhouette")
    if (laceLookRes.mode === "neutral_silhouette") {
      assert.equal(laceLookRes.silhouetteId, "lace_set")
    }
  })

  it("maps garment size selections to all 4 body size tiers and computes smooth optical zoom", () => {
    assert.equal(inferBodySizeFromSelections(["32", "B"]), "xs-s")
    assert.equal(inferBodySizeFromSelections(["XS"]), "xs-s")
    assert.equal(inferBodySizeFromSelections(["34", "C"]), "m")
    assert.equal(inferBodySizeFromSelections(["M"]), "m")
    assert.equal(inferBodySizeFromSelections(["38", "D"]), "l-xl")
    assert.equal(inferBodySizeFromSelections(["XL"]), "l-xl")
    assert.equal(inferBodySizeFromSelections(["XXL"]), "xxl")
    assert.equal(inferBodySizeFromSelections(["42", "E"]), "xxl")

    assert.deepEqual(getOpticalZoomForCategory("full_set", true), {
      scale: 1,
      translateYPercent: 0,
    })
    assert.deepEqual(getOpticalZoomForCategory("upper_only", true), {
      scale: 1.56,
      translateYPercent: 18,
    })
    assert.deepEqual(getOpticalZoomForCategory("lower_only", true), {
      scale: 1.52,
      translateYPercent: -20,
    })
  })
})
