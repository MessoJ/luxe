export type LuxeCatalogVariant = {
  sku: string
  options: Record<string, string>
  stockedQuantity: number
}

export type LuxeCatalogProduct = {
  handle: string
  title: string
  description: string
  categoryHandles: string[]
  price: number
  compareAtPrice?: number
  hygieneSealed: boolean
  image: string
  options: { title: string; values: string[] }[]
  variants: LuxeCatalogVariant[]
}

const colors = {
  Black: "BLK",
  Cocoa: "COC",
  "Warm Nude": "NUD",
  "Dusty Rose": "ROS",
  Espresso: "ESP",
  Ivory: "IVO",
  "Heather Grey": "GRY",
  Burgundy: "BUR",
  Champagne: "CHA",
  Blush: "BLH",
  "Midnight Black": "MBK",
  "Crimson Tartan": "CRT",
  Caramel: "CAR",
  Nude: "NUD",
} as const

type Color = keyof typeof colors

// KES amounts use whole major units; Medusa price inputs are not subunit values.
const kesAmount = (majorUnits: number) => majorUnits

function colorSizes(
  prefix: string,
  productColors: readonly Color[],
  sizes: readonly string[],
  outOfStockSkus: readonly string[] = [],
): LuxeCatalogVariant[] {
  return productColors.flatMap((color) =>
    sizes.map((size) => {
      const sku = `${prefix}-${colors[color]}-${size}`
      return {
        sku,
        options: { Color: color, Size: size },
        stockedQuantity: outOfStockSkus.includes(sku) ? 0 : 25,
      }
    }),
  )
}

function colorBraSizes(
  productColors: readonly Color[],
  sizes: readonly { band: string; cup: string }[],
): LuxeCatalogVariant[] {
  return productColors.flatMap((color) =>
    sizes.map(({ band, cup }) => ({
      sku: `BRA-CLD-${colors[color]}-${band}${cup}`,
      options: { Color: color, Band: band, Cup: cup },
      stockedQuantity:
        color === "Black" && band === "32" && cup === "B" ? 0 : 25,
    })),
  )
}

function oneOption(
  prefix: string,
  option: string,
  values: readonly string[],
  codes?: Readonly<Record<string, string>>,
): LuxeCatalogVariant[] {
  return values.map((value) => ({
    sku: `${prefix}-${codes?.[value] ?? value}`,
    options: { [option]: value },
    stockedQuantity: 25,
  }))
}

function colorSizeOptions(
  productColors: readonly Color[],
  sizes: readonly string[],
) {
  return [
    { title: "Color", values: [...productColors] },
    { title: "Size", values: [...sizes] },
  ]
}

const braMatrix = [
  { band: "32", cup: "B" },
  { band: "32", cup: "C" },
  { band: "34", cup: "B" },
  { band: "34", cup: "C" },
  { band: "34", cup: "D" },
  { band: "36", cup: "C" },
  { band: "36", cup: "D" },
  { band: "38", cup: "D" },
] as const

const braColors = ["Black", "Caramel", "Espresso"] as const
const laceColors = ["Burgundy", "Black"] as const
const everydayColors = ["Black", "Warm Nude", "Cocoa"] as const
const thongColors = ["Black", "Dusty Rose", "Espresso"] as const
const sizeXsXl = ["XS", "S", "M", "L", "XL"] as const
const sizeSxL = ["S", "M", "L", "XL"] as const

export const LUXE_CATALOG_CATEGORIES = [
  { handle: "panties", name: "Panties" },
  { handle: "bras", name: "Bras" },
  { handle: "lingerie", name: "Lingerie" },
  { handle: "sleepwear", name: "Sleepwear & Pajamas" },
  { handle: "essentials", name: "Body Tape & Essentials" },
  { handle: "period-care-packages", name: "Period Care Packages" },
  { handle: "other-packages", name: "Other Packages & Bundles" },
] as const

export const LUXE_CATALOG: LuxeCatalogProduct[] = [
  {
    handle: "lounge-boxer-shorts",
    title: "Relaxed Cotton Boxer Shorts",
    description:
      "Breathable 100% combed cotton relaxed-fit lounge boxers with soft elastic waistband for sleep or home wear.",
    categoryHandles: ["panties", "sleepwear"],
    price: kesAmount(1250),
    compareAtPrice: kesAmount(1500),
    hygieneSealed: true,
    image: "boxer-shorts-packshot.jpeg",
    options: colorSizeOptions(["Ivory", "Heather Grey", "Black"], sizeSxL),
    variants: colorSizes(
      "PNT-BOX",
      ["Ivory", "Heather Grey", "Black"],
      sizeSxL,
    ),
  },
  {
    handle: "seamless-everyday-panties",
    title: "Second-Skin Seamless Panties",
    description:
      "Zero-VPL laser-cut microfiber everyday briefs with breathable cotton gusset that disappear under fitted outfits.",
    categoryHandles: ["panties"],
    price: kesAmount(650),
    hygieneSealed: true,
    image: "seamless-panties-bikini.jpeg",
    options: colorSizeOptions(everydayColors, sizeXsXl),
    variants: colorSizes("PNT-SEAM", everydayColors, sizeXsXl, [
      "PNT-SEAM-COC-XS",
    ]),
  },
  {
    handle: "seamless-thongs",
    title: "No-Show Seamless Thongs",
    description:
      "Ultra-smooth bonded-edge microfiber thong designed for zero panty lines under bodycon dresses and activewear.",
    categoryHandles: ["panties"],
    price: kesAmount(600),
    hygieneSealed: true,
    image: "seamless-thongs.jpeg",
    options: colorSizeOptions(thongColors, sizeXsXl),
    variants: colorSizes("PNT-STHG", thongColors, sizeXsXl),
  },
  {
    handle: "classic-cotton-thongs",
    title: "Everyday Ribbed Thongs",
    description:
      "Soft stretch-cotton low-rise thongs with a flexible logo-free waistband built for all-day breathability.",
    categoryHandles: ["panties"],
    price: kesAmount(550),
    compareAtPrice: kesAmount(700),
    hygieneSealed: true,
    image: "classic-cotton-thongs.jpeg",
    options: colorSizeOptions(thongColors, sizeSxL),
    variants: colorSizes("PNT-THG", thongColors, sizeSxL),
  },
  {
    handle: "champagne-satin-pajamas",
    title: "Silk-Touch Satin Pajama Set",
    description:
      "Two-piece button-down long-sleeve top and relaxed drawstring trousers in fluid satin with contrast piping.",
    categoryHandles: ["sleepwear"],
    price: kesAmount(3800),
    compareAtPrice: kesAmount(4500),
    hygieneSealed: false,
    image: "satin-pajamas.jpeg",
    options: colorSizeOptions(
      ["Champagne", "Blush", "Midnight Black"],
      sizeSxL,
    ),
    variants: colorSizes(
      "SLP-SATP",
      ["Champagne", "Blush", "Midnight Black"],
      sizeSxL,
    ),
  },
  {
    handle: "seamless-bikini-panties",
    title: "Seamless Bikini Panties",
    description:
      "Mid-rise cheek-flattering seamless bikini cut in four-way stretch microfiber with moisture-wicking cotton lining.",
    categoryHandles: ["panties"],
    price: kesAmount(650),
    hygieneSealed: true,
    image: "seamless-bikini-panties.jpeg",
    options: colorSizeOptions(everydayColors, sizeXsXl),
    variants: colorSizes("PNT-SBIK", everydayColors, sizeXsXl),
  },
  {
    handle: "sexy-lace-bikini-panties",
    title: "Scalloped Sexy Lace Bikini Panties",
    description:
      "Sheer floral scalloped lace bikini panty with soft stretch trim and pure cotton gusset for everyday luxury.",
    categoryHandles: ["panties", "lingerie"],
    price: kesAmount(850),
    compareAtPrice: kesAmount(1050),
    hygieneSealed: true,
    image: "lace-bikini-panties.jpeg",
    options: colorSizeOptions(laceColors, sizeSxL),
    variants: colorSizes("LNG-LBIK", laceColors, sizeSxL),
  },
  {
    handle: "christmas-tartan-pajamas",
    title: "Festive Tartan Christmas Pajamas",
    description:
      "Cozy brushed cotton-flannel holiday pajama set in classic crimson-and-pine tartan with crisp ivory piping.",
    categoryHandles: ["sleepwear"],
    price: kesAmount(4200),
    compareAtPrice: kesAmount(4900),
    hygieneSealed: false,
    image: "christmas-pajamas.jpeg",
    options: colorSizeOptions(["Crimson Tartan"], ["S", "M", "L", "XL", "XXL"]),
    variants: oneOption("SLP-XMAS-CRT", "Size", [
      "S",
      "M",
      "L",
      "XL",
      "XXL",
    ]).map((variant) => ({
      ...variant,
      options: { Color: "Crimson Tartan", Size: variant.options.Size },
    })),
  },
  {
    handle: "ribbed-modal-boy-shorts",
    title: "Soft Modal Boy Shorts",
    description:
      "Full-coverage low-waist boy shorts crafted from ultra-soft ribbed modal fabric that resists rolling or riding up.",
    categoryHandles: ["panties"],
    price: kesAmount(800),
    hygieneSealed: true,
    image: "ribbed-modal-boy-shorts.jpeg",
    options: colorSizeOptions(["Black", "Heather Grey", "Ivory"], sizeSxL),
    variants: colorSizes(
      "PNT-BOYS",
      ["Black", "Heather Grey", "Ivory"],
      sizeSxL,
    ),
  },
  {
    handle: "lift-boob-tape-kit",
    title: "All-Day Lift Boob Tape + Nipple Covers",
    description:
      "Sweat-resistant 5m stretch cotton-spandex breast lift tape paired with reusable matte silicone petal covers for backless & plunge outfits.",
    categoryHandles: ["essentials"],
    price: kesAmount(1450),
    compareAtPrice: kesAmount(1800),
    hygieneSealed: true,
    image: "boob-tape-kit.jpeg",
    options: [{ title: "Shade", values: ["Caramel", "Espresso", "Nude"] }],
    variants: oneOption(
      "ESS-BTAP",
      "Shade",
      ["Caramel", "Espresso", "Nude"],
      { Caramel: "CAR", Espresso: "ESP", Nude: "NUD" },
    ).map((variant) => ({ ...variant, sku: `${variant.sku}-5M` })),
  },
  {
    handle: "delicate-lace-gstring",
    title: "Delicate Lace G-String",
    description:
      "Minimalist stretch-lace G-string with sleek elastic side straps and breathable cotton-lined front panel.",
    categoryHandles: ["panties", "lingerie"],
    price: kesAmount(700),
    hygieneSealed: true,
    image: "delicate-lace-gstring.jpeg",
    options: colorSizeOptions(laceColors, ["XS", "S", "M", "L"]),
    variants: colorSizes("LNG-GSTR", laceColors, ["XS", "S", "M", "L"]),
  },
  {
    handle: "cloud-wireless-tshirt-bra",
    title: "Cloud Seamless Wireless Bra",
    description:
      "Smooth molded wireless T-shirt bra with adjustable straps and zero-dig band engineered for invisible everyday support.",
    categoryHandles: ["bras"],
    price: kesAmount(2200),
    compareAtPrice: kesAmount(2600),
    hygieneSealed: false,
    image: "seamless-bras.jpeg",
    options: [
      { title: "Color", values: [...braColors] },
      { title: "Band", values: ["32", "34", "36", "38"] },
      { title: "Cup", values: ["B", "C", "D"] },
    ],
    variants: colorBraSizes(braColors, braMatrix),
  },
  {
    handle: "scalloped-lace-bralette",
    title: "Floral Scalloped Lace Bralette",
    description:
      "Unlined plunge floral lace bralette with wide supportive underband—pairs directly with Scalloped Sexy Lace Bikini Panties.",
    categoryHandles: ["bras", "lingerie"],
    price: kesAmount(1850),
    hygieneSealed: false,
    image: "scalloped-lace-bralette.jpeg",
    options: colorSizeOptions(laceColors, sizeSxL),
    variants: colorSizes("BRA-LACE", laceColors, sizeSxL),
  },
  {
    handle: "period-care-comfort-box",
    title: "Cycle Comfort Period Care Package",
    description:
      "Curated cycle relief box: 2× leakproof period briefs, plush knit hot water bottle, organic cotton pad pouch, soothing herbal tea, and silk scrunchie.",
    categoryHandles: ["period-care-packages"],
    price: kesAmount(4500),
    compareAtPrice: kesAmount(5200),
    hygieneSealed: true,
    image: "period-care-package.jpeg",
    options: [{ title: "Size", values: [...sizeSxL] }],
    variants: oneOption("PKG-PER-COMF", "Size", sizeSxL),
  },
  {
    handle: "luxury-night-in-gift-box",
    title: "Satin & Lace Night-In Package",
    description:
      "Gift-ready ribbon box pairing a champagne satin lounge robe, matching silk eye mask, and delicate black lace G-string.",
    categoryHandles: ["other-packages", "lingerie"],
    price: kesAmount(5500),
    compareAtPrice: kesAmount(6400),
    hygieneSealed: true,
    image: "gstring-gift-package.jpeg",
    options: [{ title: "Size", values: [...sizeSxL] }],
    variants: oneOption("PKG-NGHT-BOX", "Size", sizeSxL),
  },
]
