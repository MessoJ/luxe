export const LUXE_APPROVED_LOOKS = [
  {
    look_number: "Look 01",
    title: "Everyday Seamless Set",
    handle: "look-01",
    sort_order: 1,
    subtitle: "Confidence in every layer",
    description: "Seamless comfort. Timeless elegance.",
    hero_image_asset: "look-01-everyday-seamless.jpeg",
    color_image_assets: {
      "Warm Nude": "look-01-everyday-seamless.jpeg",
      Black: "look-01-black.jpeg",
      Cocoa: "look-01-cocoa.jpeg",
      Caramel: "look-01-caramel.jpeg",
      Espresso: "look-01-espresso.jpeg",
    } as Record<string, string>,
    hero_image_url: null,
    cutout_image_url: null,
    hotspots: {
      points: [
        { product_handle: "cloud-wireless-tshirt-bra", x: 68, y: 52 },
        { product_handle: "seamless-bikini-panties", x: 68, y: 76 },
      ],
    },
    metadata: { is_placeholder: false },
    bundle_price_kes: 2550,
    compare_at_price_kes: 2850,
    status: "published",
    items: [
      {
        product_handle: "cloud-wireless-tshirt-bra",
        label: "Bra",
        position: 1,
      },
      {
        product_handle: "seamless-bikini-panties",
        label: "Panties",
        position: 2,
      },
    ],
  },
  {
    look_number: "Look 02",
    title: "Midnight Lace Duo",
    handle: "look-02",
    sort_order: 2,
    subtitle: "Seductive. Refined.",
    description: "Delicate scalloped lace crafted for effortless allure.",
    hero_image_asset: "look-02-midnight-lace.jpeg",
    color_image_assets: {
      Black: "look-02-midnight-lace.jpeg",
      Burgundy: "look-02-burgundy.jpeg",
    } as Record<string, string>,
    hero_image_url: null,
    cutout_image_url: null,
    hotspots: {
      points: [
        { product_handle: "scalloped-lace-bralette", x: 66, y: 50 },
        { product_handle: "sexy-lace-bikini-panties", x: 66, y: 74 },
      ],
    },
    metadata: { is_placeholder: false },
    bundle_price_kes: 2400,
    compare_at_price_kes: 2700,
    status: "published",
    items: [
      {
        product_handle: "scalloped-lace-bralette",
        label: "Bralette",
        position: 1,
      },
      {
        product_handle: "sexy-lace-bikini-panties",
        label: "Bikini",
        position: 2,
      },
    ],
  },
  {
    look_number: "Look 03",
    title: "Cozy Holiday Night-In",
    handle: "look-03",
    sort_order: 3,
    subtitle: "Evening loungewear",
    description: "Soft tartan satin-trim comfort for slow nights in.",
    hero_image_asset: "look-03-cozy-holiday.jpeg",
    color_image_assets: {
      "Crimson Tartan": "look-03-cozy-holiday.jpeg",
    } as Record<string, string>,
    hero_image_url: null,
    cutout_image_url: null,
    hotspots: {
      points: [
        { product_handle: "christmas-tartan-pajamas", x: 65, y: 48 },
        { product_handle: "ribbed-modal-boy-shorts", x: 65, y: 72 },
      ],
    },
    metadata: { is_placeholder: false },
    bundle_price_kes: 4600,
    compare_at_price_kes: 5000,
    status: "published",
    items: [
      {
        product_handle: "christmas-tartan-pajamas",
        label: "Pajama set",
        position: 1,
      },
      {
        product_handle: "ribbed-modal-boy-shorts",
        label: "Boy shorts",
        position: 2,
      },
    ],
  },
] as const
