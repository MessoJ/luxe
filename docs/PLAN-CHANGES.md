# Proposed PLAN.md Changes

This is a proposal only. `docs/PLAN.md` is the owner-approved baseline at `986cfa6`; propose future changes here and wait for owner approval.

## Phase 1 gate

Keep Phase 1 limited to:

- Looks/Bundles module and API, including mixed-size cart insertion and per-SKU inventory validation.
- Reviews (verified purchase, fit feedback, moderation state), Wishlist, and Search History modules and APIs.
- Admin API CRUD routes and tests for each custom module; no custom Admin UI in this phase.
- Apparel options and Band × Cup variant data, `hygiene_sealed` metadata, and compare-at pricing.
- Meilisearch product index and facet queries.
- Integration tests for variant filtering, mixed-size bundles, and Meilisearch facets.

Move shipping-status simulator and courier milestones to Phase 5. Move custom Admin UI screens to Phase 6.

## Built-in Medusa Admin capabilities

Before any custom Admin UI is considered, use the built-in Admin for:

- Products, product options, and variants.
- Product CSV import and export.
- Orders.
- Promotions.
- Inventory items, stock quantities, locations, and reservations.
- Inventory CSV export. The reviewed documentation confirms export; it does not establish a built-in inventory CSV import.

References:

- https://docs.medusajs.com/user-guide/products
- https://docs.medusajs.com/user-guide/products/import
- https://docs.medusajs.com/user-guide/products/export
- https://docs.medusajs.com/user-guide/orders
- https://docs.medusajs.com/user-guide/promotions
- https://docs.medusajs.com/user-guide/inventory
- https://docs.medusajs.com/user-guide/inventory/export

## Seed constraints

- Seed only owner-approved Looks 01, 02, and 03, with their supplied component products and bundle prices.
- Seed only WELCOME10, PANTY3PACK, and FESTIVE15. FESTIVE15 must remain inactive until its dates are set.
- Do not add invented products, looks, promotion terms, or production reviews. Any development-only review fixtures must be isolated from production seeding.
- Keep prices tax-inclusive.

The canonical `docs/owner-inputs/looks-and-promotions.md` file was not present in this workspace during the database audit. The current database contains these records, but exact comparison against the owner-input file remains unverified; do not seed or modify them without owner approval.

## Build order

1. Looks/Bundles and mixed-size cart validation.
2. Reviews, Wishlist, and Search History.
3. Meilisearch facet integration tests.

Do not begin Phase 2 until the revised Phase 1 gate passes and the owner says GO.

## Phase 5 launch blocker: Admin order-detail widget

Add a small, read-only widget to Medusa Admin's order detail view showing:

- The persisted `discreet_packaging` order flag.
- The selected shipping method name.

Phase 5 launch is blocked until the widget reads these values from the order's
Medusa metadata/fulfillment data and displays them for existing and newly
created orders. This is an Admin extension, not a separate Admin application.

## Owner-approved Phase 5 sequencing exception (2026-12-04)

The owner instructed: “Work on phase 5 and document this decision”. Phase 5
implementation is authorized to begin while Phase 3 and Phase 4 exit gates
remain open. This is an explicit sequencing exception only: it does not mark
either earlier phase as passed, waive their exit criteria, or authorize Phase 6.
Phase 5 remains governed by its existing scope and exit gate in `PLAN.md`.

## Owner-approved Phase 4 amendments (2026-12-02)

The owner approved these changes to Phase 4. They amend scope only; do not edit
`docs/PLAN.md` directly. The Looks hotspot editor and a minimal Storefront
Settings screen move from Phase 6 into Phase 4. Roles, banners, marketing, and
the full Admin remain in Phase 6.

### Images and placeholders

- Use only files in `assets/seed-media/` for the look stage. Do not download,
  synthesize, or invent product or model photography.
- For a Look without a hero image, compose a flat-lay card from its component
  product photos, served through the media pipeline derivatives, on the
  approved neutral token background.
- Persist `metadata.is_placeholder: true` for composed or temporary Look
  imagery and record every placeholder in `docs/verification-log.md`.
- Add a Phase 7 launch check that fails while a placeholder asset is in use in
  production.
- The owner supplies real Look/model images and cutouts through the Admin.

### Lookbook stage and drawer

- Render every published Look as a centered, sharp composition from its pieces
  or its hero image, with adjacent Looks blurred and scaled down. Swipe, arrows,
  keyboard navigation, pause/play, reduced-motion support, and a rail numbered
  `01..N` must use the live number of Looks.
- Hotspots use coordinates persisted on the Look. On composed cards, hotspot
  positions are derived from the composed piece layout rather than stored
  coordinate literals.
- The bottom stage bar shows the Look title and module-provided bundle price,
  an `Add full look to bag · KES X` action, and a control for the `In this look`
  drawer. The action stays disabled with a reason until every piece has a valid
  colour and size.
- The drawer selects colour before size; bras select colour, band, then cup.
  Unavailable options are struck through using live variant inventory.
- Hide category pills below a configurable minimum Look count (default 6);
  category filtering must never leave the stage empty.

### Phase 4 Admin extensions

- Extend Medusa Admin using the Admin SDK; do not create a separate app.
- The Looks screen creates and edits title, subtitle, order, publication state,
  pieces, bundle and compare-at prices, hero image, cutout, and hotspots;
  supports image upload/replacement through the File Module, click/drag hotspot
  placement with a live preview, reordering, and publish/unpublish; and marks
  placeholders clearly.
- The minimal Storefront Settings screen is backed by a typed settings module
  and Zod-validated Admin APIs. It manages:
  - discounted, tax-inclusive KES free-delivery threshold and progress wording;
  - Lookbook autoplay and interval;
  - category-pill visibility threshold;
  - category-pair suggestion rules and maximum suggestions;
  - recently viewed/suggested item count in the cart drawer.
- Any Admin user may edit these settings in Phase 4. Owner/Staff/Support role
  enforcement remains Phase 6.
- Changes revalidate storefront cache tags without a redeploy.
- Include Admin API tests for Look and Settings mutations.

### Cart drawer

- Free-delivery progress uses the discounted, tax-inclusive item subtotal and
  backend-configured threshold and wording. Never say `free shipping included`;
  Rush and Fargo Standard Upcountry are excluded.
- `Complete the look` comes from the Looks module; category-pair suggestions
  come from backend rules and Store API data, never hardcoded products/pairs.
- Arrival estimate comes from the selected delivery method's cutoff and
  transit time. Include `Shipping calculated at checkout`.
- The floating dock retains a live cart count. Images use stored media
  derivatives via `next/image`; only each page's LCP image is priority-loaded.

### Phase 4 defect fixes

The Phase 4 gate includes mobile and desktop Playwright assertions for: page
bottom spacing so the dock never covers the Add to bag action; Band × Cup
availability for each colour; a colour picker; hidden mobile horizontal
scrollbars; desktop header alignment; removal of Medusa starter footer content
and categories in favor of the seven owner-approved categories; and Fraunces
loaded with `next/font` (subject to its verified license).

### Phase 7 placeholder launch blocker

Add a production launch check that queries Look and product media metadata and
fails if any active production storefront asset has `is_placeholder: true`.
This is a launch blocker even if all other Phase 7 checks pass.

## Approved Phase 6 announcement bar and execution notes (2026-12-08)

The owner approved all pending proposals and authorized Phase 6 (`proceed with phase 6, I have approved all proposals`):

- **Announcement bar Content Block (approved):** Implement the storefront announcement bar as a scheduled `ContentBlock` in Phase 6b with initial copy `Free standard delivery over KES 5,000`.
- **Ad-platform & AI credentials sequencing (owner decision):** Meta, TikTok, GA4, and Google Ads credentials/IDs (and the Phase 8 AI API key later) will be supplied by the owner after both backend and storefront implementations are built, during final live testing. The codebase uses real production interfaces and Owner-only Admin Marketing Settings with unconfigured (`null`) defaults and never invents or hardcodes placeholder IDs or tokens.
- **Admin UI/UX simplification (owner instruction):** Improve/replace custom Medusa Admin SDK UI screens (`apps/backend/src/admin/`) for non-technical operators while keeping Medusa Admin as the Admin application (Admin SDK) and preserving all existing backend integrations.

## Phase 8 candidate: virtual try-on

Virtual try-on is out of scope for the current phases. Consider it only as a
Phase 8 candidate, and only if the owner supplies garment imagery aligned for
the try-on experience. This is a candidate for discussion, not an approved
commitment.


### Storefront & Admin UX Overhaul + 3D Garment Simulation (2026-12-09)
- **Admin Navigation & Role Landing**:
  - Bundle legacy/replaced built-in Medusa Admin links (`Orders`, `Products`, `Inventory`, `Customers`, `Promotions`, `Price Lists`) into a collapsible bottom section (`Classic Medusa tools`, collapsed by default) inside `@medusajs/dashboard`.
  - Add role-aware post-login landing routes (`Owner` → `/luxe-dashboard`; fulfillment/orders roles → `/shipments`; marketing/content roles → `/content-blocks`; merchandiser/catalog roles → `/looks`) and unify duplicate custom Admin views (`Orders & dispatch`, `Customer care`, `Catalog, looks & 3D`), plus a thumb-friendly mobile Admin bottom navigation dock (`lg:hidden`).
- **3D 360° Garment & Cloth Try-On Simulation**:
  - Add `three` + `@types/three` to `@dtc/storefront` and `@dtc/backend` (for Admin 3D Studio preview) to render a real-time 360° interactive WebGL mannequin with half/full torso framing (`upper_half`, `lower_half`, `full_set` excluding lower legs), independent per-piece color switching (`Bra` vs `Panties` mix-and-match in Try This Look and PDP), procedural fabric shading, and subtle cloth wave sway.
  - Add Admin Portal `3D Garment Studio` controls inside `Catalog, looks & 3D` and `/admin/catalog-3d` APIs so merchants can configure garment coverage, fabric shader, and color hex mappings per product and per look without code edits.
- **Storefront Refinements (Hero, Cart, Footer, Category/PDP)**:
  - Hero Lookbook (`LookbookStage`): make slideshow auto-advance enabled by default (`DEFAULT_STOREFRONT_SETTINGS.lookbook_autoplay.enabled = true`, still respecting `prefers-reduced-motion`), remove Play/Pause button and unnecessary hero chrome, and replace circled `01 02 03` buttons with tiny look/piece thumbnail previews.
  - Laptop Cart (`CartDropdown` / `CartPreview` + `CartSheet`): fix `hidden small:block` → `hidden md:block`, restore legible light editorial card tokens inside `CartPreview`, prevent dual popup + drawer collision on laptop while preserving the phone bottom sheet UX.
  - Footer: remove the unused newsletter subscription form/button cleanly (`PLAN.md` Section 4 storefront settings/footer parity).
  - Category/Collection & PDP mobile polish: convert vertical stacked `SORT BY` pills to horizontal scrollable pills, clear redundant `"Product details are not available yet."` fallback and duplicate `"Delivery & returns"` row on PDP, and improve bottom dock clearance.

### Photorealistic 360° Fit Preview Replacement (2026-12-10)
- **Replace Three.js procedural mannequin with `<PhotorealisticFitPreview />`**:
  - Remove `three`, `@types/three`, and code-generated Three.js meshes (`mannequin-scene.ts`, Three.js `AdminMannequin3DPreview`) from `@dtc/storefront` and `@dtc/backend`.
  - Add reusable `<PhotorealisticFitPreview />` engine supporting 8-angle (`0°`–`315°` at `45°` increments) drag/touch scrubbing, `"Spin"` auto-rotation, `"Front"` (`0°`) / `"Side"` (`90°`) / `"Back"` (`180°`) snap buttons, full active-color frame preloading, preserved rotation angle during color switches, multi-piece set mix-and-match support, and skin-tone switching (`Warm Brown`, `Deep`, `Tan`, `Fair`).
  - Store generated studio turntable assets at `/assets/fit-preview/{productId}/{color}/{skinTone}/frame_{0..7}.webp` with a manifest (`manifest.json` + generated TS lookup) and automatic fallback to high-res product/look studio carousels whenever an ungenerated colorway or skin tone is selected.
  - Upgrade Admin Studio (`Catalog, looks & 3D`) with live turntable readiness badges and a 4×2 contact-sheet slicer (`POST /admin/catalog-3d/:id/frames`) so operators can upload real multi-angle studio photography directly from Medusa Admin.
  - Generation quota note (2026-12-10): Full 8-angle studio turntable sheets for `cloud-wireless-tshirt-bra` (`Black`, `Warm Brown`) and `seamless-everyday-panties` (`Black`, `Warm Brown`) were generated and sliced cleanly; subsequent parallel image-generation batches returned upstream quota exhaustion (`HTTP 429 RESOURCE_EXHAUSTED`), so remaining colorways/sets use the studio-carousel fallback until additional 8-angle sheets are generated or uploaded in Admin Studio.

### Reusable Multi-Size Fit Shells, Dynamic Focus & Laptop Hero Framing (2026-12-10)
- **Universal Multi-Size Studio Body Shells**:
  - Build real-human studio body shells (`/assets/fit-preview/shells/{full_set,upper_only,lower_only}/{petite,regular,curvy}/frame_{0..7}.webp` + `{skin,upper,lower}_mask_{0..7}.png`) via `scripts/build-reusable-fit-shells.mjs`, paired with client-side 2D photo compositing (`shell-compositor.ts`) preserving photographic lighting, fabric texture (`seamless_matte`, `satin_sheen`, `floral_lace`, `cotton_rib`, `flannel_tartan`), and calibrated skin-tone balance across every product, custom swatch, mix-and-match pairing, and future Admin collection.
  - Map chosen size/band selections (`30–32` / `XS–S` → `petite`, `34–36` / `M` → `regular`, `38+` / `L–XL` → `curvy`) directly to `PhotorealisticFitPreview`, plus provide interactive `XS/S`, `M`, `L/XL` proportion toggles.
- **Try This Look Mobile Sticky Preview & Dynamic Category Focus**:
  - Restore mobile sticky pinning (`position: sticky` top-52px) exclusively on the Fit Preview card wrapper in `#look-pieces-panel` while piece cards scroll smoothly underneath.
  - Start preview in `full_set` before the user edits pieces, switch automatically to `upper_only` or `lower_only` as soon as the user starts configuring a piece, and return to `full_set` upon completion (plus explicit `Full set | Upper | Lower` switcher pills).
  - Slow and smooth turntable auto-spin cadence (`1050ms` per 45° step with smooth crossfade) while keeping instant drag/touch swipe rotation.
- **Laptop Hero Framing & Admin Terminology**:
  - Adjust desktop hero height (`min(calc(100svh - 88px), 740px)`) and portrait stage width/anchoring (`lg:w-[54%] xl:w-[49%] object-[50%_10%]`) so editorial 3:4 look photography fits cleanly above the fold on laptop viewports (`1440×900` / `1366×768`) without lower-torso clipping.
  - Update remaining `"3D"` Admin Studio copy to `"360° Fit Studio"` / `"Enable 360° Fit Preview"`.

### Unbroken Human 360° Fit Silhouettes, Strict Fallback, Lookbook Polish & Single-Scroll Modal (2026-12-11)
- **Eliminate Waist-Stitching & Procedural 2D Overlays**:
  - Removed split upper/lower waist-stitching (`composeSetMixMatch` and legacy `/assets/fit-preview/shells/`) and removed all procedural 2D Canvas/CSS pattern overlays (tartan grids, rib stripes, lace dots) from `shell-compositor.ts`.
  - Replaced with unbroken full-torso neutral light-grey (`#E2E2E2`) studio sequences paired with connected 2-tier BFS region-growing mask extraction (`scripts/build-fit-preview-assets.mjs`: backdrop exclusion + `morphClose(5)` + crease bridge filling + 2-pass `softEdgeDilate`) and dark-color luminance/specular curvature lift in `tintNeutralGarmentPixel` (preserving seam & fold depth on `#171618` Black).
- **Verified 360° Silhouettes & Optical Auto-Focus**:
  - Sliced verified unbroken 8-angle studio turntables for `seamless_set`, `boyshort` (waisted-to-mid-thigh crop), and `christmas-tartan-pajamas/crimson-tartan` across 4 body size tiers (`xs-s`, `m`, `l-xl`, `xxl`) and 4 skin tones (`Warm Brown`, `Deep`, `Tan`, `Fair`).
  - Added smooth optical zoom (`1×` `full_set`, `1.56×` `upper_only`, `1.52×` `lower_only`) synced automatically to piece editing + size/band/cup selection, `12s/turn` continuous `requestAnimationFrame` crossfade `Spin`, and `LookbookStage` `toLookbookProduct` `handle` forwarding so Look 03 renders the live 360° Crimson Tartan Pajamas turntable.
  - Remaining 3 silhouettes (`thong`, `lace_set` 360°, satin `pajama_set` 360°) hit the 4h59m `generate_image` quota (`HTTP 429 RESOURCE_EXHAUSTED`) and remain cleanly excluded from `"360° Fit Preview"` toggles (strict no-duplicate-flat-lay ban via `hideIfNo360` + `hasVerified360FitAssets`).
- **Single-Piece SKU Accuracy, Lookbook Sticky & Modal Scroll**:
  - Replaced `Scalloped Sexy Lace Bikini Panties` image (`lace-lingerie-set.jpeg` → single-piece burgundy `lace-bikini-panties.jpeg`) in `luxe-catalog.ts` and the live Medusa DB.
  - Moved `"IN THIS LOOK"` summary card above the mobile sticky preview sentinel with `IntersectionObserver` `pinnedCompact` mode (zero mid-line price clipping) and adjusted `lg+` hero `LookStageCard` (`aspect-[3/4]`) + stage height (`min(calc(100svh-88px), 820px)`).
  - Refactored `QuickAddSheet` (`Choose options`) to a single `flex-1` scroll body (`quick-add-scroll-body`) with only header & CTA pinned and ultra-compact `modalCompact` 360° preview when active.

### Global Audit, Shared Variant Controller & Mask Polish Pass (2026-12-12)
- **Full 15-SKU Catalog & Image Quota Audit**:
  - Audited all 15 live Medusa SKUs (`GET /store/products?limit=50`) and probed `image-generator` once (`HTTP 429 RESOURCE_EXHAUSTED`, ~1h34m13s cooldown). Per strict anti-faking rules, SKUs lacking bespoke 360° human turnables keep preview & toggle hidden cleanly until image-generation quota resets.
- **2-Pass Anti-Aliased Mask Smoothing**:
  - Upgraded `softEdgeDilate` in `scripts/build-fit-preview-assets.mjs` to a 2-pass `boxBlur` + `smoothstep(14, 230, v)` ramp across `seamless_set` and `boyshort` sprites, removing `180°` waistband stair-stepping and edge bleed.
- **Universal Shared Variant Selection Controller & `0°` Default Start Angle**:
  - Extracted shared logic into `apps/storefront/src/lib/hooks/variant-selection.ts` and `use-product-variant-selection.ts` (`Color`/`Shade` ordered first, `Size` second; auto-selects first in-stock Color on mount with active swatch ring; resolves variant & enables sticky/modal `"Add to bag"` CTA + `"Ivory · XL"` summary immediately when Size is picked; syncs body-shell size tier dynamically).
  - Wired shared controller across PDP (`product-actions`), QuickAdd (`quick-add-sheet.tsx`), `LookbookStage` (`lookbook-stage/index.tsx`), and `option-select.tsx`.
  - Updated `<PhotorealisticFitPreview />` to initialize at `0°` Front per instance key (`look:{lookId}` / `product:{productId}`) while preserving active rotation angle across Color/Size changes.

### `pajama_set` 360° Human Silhouette & Boxer Shorts Packshot Rollout (2026-12-12)
- **`pajama_set` 360° Human Silhouette (`champagne-satin-pajamas`)**:
  - Generated unbroken neutral pale silver-grey 8-angle turntable sheet (`satin_pajama_turntable_grid_1797062819573.jpg`), extended `scripts/build-fit-preview-assets.mjs` with clamped `morphClose`, `computeOutsideBackdrop(..., { skipBottomCenter: true })`, and `mode: "full_garment"`, and built `silhouettes/pajama_set/{xs-s,m,l-xl,xxl}` (8 angles each).
  - Updated `findPieceColors` in `photorealistic-fit-preview/index.tsx` so `pajama_set` tints continuously in `Champagne`, `Blush`, `Midnight Black`, and any future admin color, while `christmas-tartan-pajamas` keeps its bespoke tartan turntable.
- **`Relaxed Cotton Boxer Shorts` Bespoke Packshot (`lounge-boxer-shorts`)**:
  - Saved generated studio packshot (`relaxed_cotton_boxer_shorts_packshot_1797062438217.jpg`) to `apps/backend/static/boxer-shorts-packshot.jpeg`, updated `apps/backend/src/data/luxe-catalog.ts`, and updated live Medusa product `prod_01M8F5A6SYS6XNH0H9GW1Y9BC6` via Admin API (`http://192.168.18.9:9002/static/boxer-shorts-packshot.jpeg`).
- **Remaining 4 360° Silhouettes (`HTTP 429` Quota Cooldown)**:
  - `thong`, `lace_set`, `g_string`, and `boob_tape` hit upstream `HTTP 429 RESOURCE_EXHAUSTED` (`4h52m37s–4h53m23s` reset timer from ~11:07+03:00 on 2026-12-12); those SKUs cleanly keep their preview and toggle hidden without faking silhouettes.

### Lookbook Per-Piece Thumbnail Fix & External Asset Drop-In Inbox (2026-12-12)
- **Per-Piece Lookbook Thumbnails (`lookbook-stage/index.tsx`)**:
  - Updated piece thumbnail resolution so `item.product.thumbnail` takes priority over the full-look hero image (`getColorImageForLook(look, pieceColor)`), fixing the visual issue where piece 2 (`Bikini`) inherited the full Look 02 portrait instead of its dedicated `lace-bikini-panties.jpeg` flat-lay.
- **Ready `lace_set` Support & Drop-In Inbox (`assets-inbox/`, `garment-config.ts`, `build-fit-preview-assets.mjs`)**:
  - Added `LACE_SILHOUETTES` + `lace_set` resolution in `apps/storefront/src/lib/3d/garment-config.ts` and `lookbook-stage/index.tsx` (stays cleanly on authentic `STUDIO LOOK` gallery until `lace_set` assets are generated).
  - Created `assets-inbox/360-turntables/`, `assets-inbox/packshots/`, and `assets-inbox/PROMPTS.md`, plus `findInboxAsset` + `upper_only` + `lace_set`/`thong`/`boob_tape`/`g_string` hooks in `scripts/build-fit-preview-assets.mjs`.

### Full Inbox Processing: 100% Wearable 360° Human Fit Previews & 100% Unique Catalog Packshots (2026-12-12)
- **All 4 Remaining 360° Human Silhouettes Built & Active**:
  - Processed `lace_set.jpeg`, `thong.jpeg`, `boob_tape.jpeg`, and `g_string.jpeg` from `assets-inbox/360-turntables/` through `scripts/build-fit-preview-assets.mjs` across all 4 body size tiers (`xs-s`, `m`, `l-xl`, `xxl`) and 4 skin tones (`Warm Brown`, `Deep`, `Tan`, `Fair`).
  - All **13 wearable SKUs** in the catalog + **Look 02 (Midnight Lace Duo)** mix-and-match now render unbroken photorealistic 360° human fit previews (`seamless_set`, `boyshort`, `pajama_set`, `christmas-tartan-pajamas`, `lace_set`, `thong`, `boob_tape`, `g_string`); both non-wearables (`period-care-comfort-box`, `luxury-night-in-gift-box`) continue hiding 360° controls cleanly.
- **All 5 Remaining Bespoke Studio Packshots Live (15/15 Unique SKUs)**:
  - Copied `ribbed-modal-boy-shorts.jpeg`, `seamless-bikini-panties.jpeg`, `classic-cotton-thongs.jpeg` (+ detail), `delicate-lace-gstring.jpeg`, and `scalloped-lace-bralette.jpeg` (+ detail) from `assets-inbox/packshots/` into `apps/backend/static/`, updated `apps/backend/src/data/luxe-catalog.ts`, and updated all 5 live Medusa DB products via Admin API.

### Final 1:1 Silhouette Parity: Loose `boxer_short` & Long-Sleeve `pajama_set` (2026-12-12)
- Processed `assets-inbox/360-turntables/boxer_short.jpeg` and `assets-inbox/360-turntables/pajama_set.jpeg` in `scripts/build-fit-preview-assets.mjs` across all 4 body size tiers (`xs-s`, `m`, `l-xl`, `xxl`).
- Updated `apps/storefront/src/lib/3d/garment-config.ts` so `boxer_short` routes strictly to its dedicated loose cotton lounge-boxer silhouette while `boyshort` keeps its fitted modal boyshort silhouette.
- Every one of the **13 wearable SKUs** now has **1:1 packshot-to-360° silhouette parity** across all 8 angles, 4 size tiers, and 4 skin tones. (No AI changes made.)

### Phone / LAN HTTP Cart, Consent & Session Cookie Fix (2026-12-12)
- **Root Cause**:
  1. `apps/storefront/src/lib/data/cookies.ts` (`setAuthToken`, `setPendingCustomer`, `setCartId`) and `apps/storefront/src/lib/data/locale-actions.ts` (`setLocaleCookie`) hardcoded `secure: process.env.NODE_ENV === "production"`. Running `next start` (`NODE_ENV=production`) on `http://192.168.18.9:18000` worked on `http://localhost:18000` (browser Secure Context exception) but caused phones accessing `http://192.168.18.9:18000` over plain HTTP LAN to silently reject `_medusa_cart_id`, `_medusa_jwt`, `_medusa_pending_customer`, and `_medusa_locale`.
  2. `apps/backend/.env` (`STORE_CORS`, `ADMIN_CORS`, `AUTH_CORS`) omitted `http://192.168.18.9:18000` (only listed `:8000`), blocking client-side `POST :9002/store/consent` CORS requests from phones, and `apps/storefront/.env.local` had `NEXT_PUBLIC_BASE_URL=http://192.168.18.9:8000` instead of `:18000`.
- **Changes Applied**:
  - Added pure helper `resolveSecureCookieFlag` in `apps/storefront/src/lib/util/cookie-security.ts` + unit test suite `apps/storefront/tests/cookie-security.test.mts` (`HTTPS` reverse-proxy & public production keep `secure: true`; plain `HTTP` / LAN private IP origins get `secure: false`).
  - Added `shouldUseSecureCookie()` in `apps/storefront/src/lib/data/cookies.ts` (reading `x-forwarded-proto`, `origin`, `referer`, `host`, and `NEXT_PUBLIC_BASE_URL`) and wired it into `setAuthToken`, `setPendingCustomer`, `setCartId`, and `setLocaleCookie` (`locale-actions.ts`).
  - Updated `apps/backend/.env` CORS lists and `apps/storefront/.env.local` `NEXT_PUBLIC_BASE_URL`, then restarted backend `:9002` and rebuilt/restarted storefront `:18000`.

### Checkout Delivery Pricing Fix (`AwilixResolutionError`) & React `#441` Error Sanitization (2026-12-12)
- **Root Causes**:
  1. `apps/backend/src/modules/luxe-manual-fulfillment/service.ts` typed its constructor argument as `MedusaContainer` and called `getLuxeStorefrontSettings(this.container_)`, which invoked `container.resolve(...)` inside the isolated Fulfillment Module's Awilix cradle proxy and threw `AwilixResolutionError: Could not resolve 'resolve'` (`500` on `POST /store/shipping-options/:id/calculate`).
  2. `apps/storefront/src/modules/checkout/components/shipping/index.tsx` displayed raw thrown Server Action errors (`Minified React error #441; visit https://react.dev/errors/441...`) directly in `<ErrorMessage />` during production (`next start`) builds.
- **Changes Applied**:
  - Updated `apps/backend/src/workflows/shipping-pricing-context.ts` so `setShippingPricingContext` resolves `getLuxeStorefrontSettings(container)` in the root container and forwards `luxe_free_delivery_threshold_kes` alongside `luxe_cart_item_total`.
  - Updated `apps/backend/src/modules/luxe-manual-fulfillment/service.ts` to remove `container.resolve` and read `context.luxe_free_delivery_threshold_kes` (falling back to `LUXE_FREE_SHIPPING_THRESHOLD_KES`), and added strict Awilix cradle proxy tests in `apps/backend/tests/luxe-manual-fulfillment.test.ts`.
  - Added `formatCustomerError` in `apps/storefront/src/lib/util/checkout-error.ts` (+ unit tests in `apps/storefront/tests/checkout-error.test.mts`), sanitized `<ErrorMessage />` (`apps/storefront/src/modules/checkout/components/error-message/index.tsx`), and added client-side Mtaani/Fargo validation plus sanitized error formatting in `apps/storefront/src/modules/checkout/components/shipping/index.tsx`.

### M-Pesa Daraja Sandbox Transaction Type & Paystack LAN/Localhost Callback Origin Fix (2026-12-12)
- **Root Causes**:
  1. `.env` had `DARAJA_SHORTCODE=174379` (Safaricom sandbox Paybill test shortcode) paired with `DARAJA_TRANSACTION_TYPE=CustomerBuyGoodsOnline`, which Safaricom's STK Push API rejected with `HTTP 400 — 400.002.02: Bad Request - Invalid TransactionType`. `LuxeDarajaProviderService.request` also dropped `errorMessage`, and `initiatePaymentSession` threw via `.catch(medusaError)` instead of returning `{ ok: false, error }`.
  2. `buildPaystackCallbackUrl` in `apps/storefront/src/lib/data/cart.ts` read `getSiteOrigin()` (`NEXT_PUBLIC_BASE_URL=http://192.168.18.9:18000`) instead of the active request host (`localhost:18000` vs LAN IP) and blocked all non-`"localhost"` HTTP origins with `"Secure checkout is unavailable for this storefront URL."`.
- **Changes Applied**:
  - Updated `.env` `DARAJA_TRANSACTION_TYPE=CustomerPayBillOnline` for sandbox shortcode `174379` (switch to `CustomerBuyGoodsOnline` when moving to a production Till shortcode).
  - Updated `apps/backend/src/modules/luxe-daraja/service.ts` to surface `errorMessage` / `ResponseDescription` on non-2xx Daraja responses (+ Vitest regression test in `apps/backend/tests/luxe-daraja.test.ts`).
  - Added `resolveCheckoutCallbackOrigin` in `apps/storefront/src/lib/util/cookie-security.ts` (+ 4 unit tests in `apps/storefront/tests/cookie-security.test.mts`) preferring the active request origin and permitting HTTPS everywhere plus plain HTTP on `localhost` / private LAN IPs while blocking plain HTTP on public domains.
  - Wired `resolveCheckoutCallbackOrigin` into `buildPaystackCallbackUrl` and caught `initiatePaymentSession` errors cleanly in `apps/storefront/src/lib/data/cart.ts`.

### M-Pesa Review-Step Confirmation, Auto-Polling & Server Completion Guard (2026-12-13)
- **Root Causes**:
  1. `apps/storefront/src/modules/checkout/components/payment-button/index.tsx` had no `LUXE_DARAJA_PROVIDER_ID` branch, falling through to the disabled `"Select a payment method"` button on `?step=review`.
  2. Safaricom `POST /mpesa/stkpushquery/v1/query` returns HTTP `500` (`errorCode: "500.001.1001"`) while an STK Push prompt is still unanswered; `LuxeDarajaProviderService` treated that as a fatal exception, and `medusa` `completeCartWorkflow` permits `pending_authorization` unless blocked by validation.
  3. Recreating `LuxeDarajaProviderService` per status poll repeated `/oauth/v1/generate` requests every 5s and triggered Safaricom HTTP `403` rate limiting.
- **Changes Applied**:
  - Updated `apps/backend/src/modules/luxe-daraja/service.ts` (`requestRaw`, `checkTransactionStatus`, and treating HTTP `500` with `errorCode: "500.001.1001"` as `{ status: "pending" }`) and `apps/backend/src/modules/luxe-daraja/config.ts` (`getDarajaOptionsFromEnv`, `getSharedDarajaProvider`, `resetSharedDarajaProvider` + `medusa-config.ts` wiring).
  - Added server guard hook `apps/backend/src/workflows/hooks/daraja-confirmed-payment.ts` (`completeCartWorkflow.hooks.validate`) blocking unpaid Daraja cart completion (`400: Approve the M-Pesa prompt on your phone before placing the order.`).
  - Added polling endpoint `apps/backend/src/api/store/carts/[cart_id]/mpesa-status/route.ts` (`GET`) returning `{ status }` with cached Daraja provider and zero PII leakage.
  - Added `getMpesaPaymentStatus` and `resendMpesaPrompt` in `apps/storefront/src/lib/data/cart.ts`, `MpesaPaymentButton` in `apps/storefront/src/modules/checkout/components/payment-button/index.tsx` (masked `07•• ••• 149`, 5s auto-poll up to 3m, `"I've paid — check now"`, retry/resend controls), and `"Approve the prompt on your phone"` copy in `apps/storefront/src/modules/checkout/components/payment/index.tsx`.

### Checkout Page UI/UX Redesign (2026-12-13)
- **Visual & Layout Upgrades (Strict `docs/design-spec.md` Tokens)**:
  - Upgraded `apps/storefront/src/app/[countryCode]/(checkout)/layout.tsx` to a sticky backdrop header with `Back to shopping cart` / `Back`, serif `Luxe & Lace` wordmark, and a `Discreet & encrypted` indicator.
  - Added `apps/storefront/src/modules/checkout/components/checkout-progress/index.tsx` (editorial serif `Checkout` H1, 4-step interactive progress strip showing completed/active/upcoming states without mobile truncation) and `apps/storefront/src/modules/checkout/components/step-badge/index.tsx` (`CheckoutStepBadge` & `checkoutCardClassName`).
  - Added `apps/storefront/src/modules/checkout/components/mobile-summary-accordion/index.tsx` and updated `checkout/page.tsx` + `checkout-summary/index.tsx` so `< 1024px` viewports show a collapsible `Order summary` bar at the top of checkout while `1024px+` displays a balanced sticky right sidebar (`gap-x-10`/`14`, `tabular-nums` totals, item count pill, cleaner discount toggle).
  - Upgraded all 4 step cards (`addresses/index.tsx`, `shipping-address/index.tsx`, `shipping/index.tsx`, `payment/index.tsx`, `payment-container/index.tsx`, `review/index.tsx`, `lib/constants.tsx`) with unified elevated `rounded-card` panels on `bg-canvas`, pill `Edit` buttons, distinct `lucide-react` payment icons (`Smartphone` for M-Pesa, `CreditCard` for Paystack card) + subtitles, discreet packaging callout card, clean `[postal_code, city]` comma joining, and responsive mobile summaries.

### TrustStrip & Footer Mobile Gap, Overflow & Hierarchy Fix (2026-12-13)
- **Root Causes**:
  1. `apps/storefront/src/styles/globals.css` applied `padding-bottom` on `.dock-content` at `@media (max-width: 767px)` even when `<footer>` was rendered beneath it, creating an 80px `#F7F5F2` band between `TrustStrip` (`#140E0C`) and `Footer` (`#0D0907`).
  2. `apps/storefront/src/modules/layout/templates/footer/index.tsx` nested a 2-column `Collections` grid inside the outer 2-column mobile grid (`gap-10`), overflowing collection text horizontally (`Whol`) on `390px` screens, and wrapped the wordmark onto 2 lines (`LUXE & / LACE`).
  3. `apps/storefront/src/modules/home/components/trust-strip/index.tsx` used generic copy without structured tile framing.
- **Changes Applied**:
  - Updated `apps/storefront/src/styles/globals.css` (`:not(:has(footer))` selector on `.dock-content` bottom padding) so mobile pages with a footer sit flush against the footer while footerless pages keep dock clearance.
  - Upgraded `TrustStrip` (`apps/storefront/src/modules/home/components/trust-strip/index.tsx`) with 4 Luxe & Lace guarantee cards (`Discreet Packaging`, `Kenya-Wide Delivery`, `M-Pesa & Card Checkout`, `Hygiene-Sealed Quality`).
  - Redesigned `Footer` (`apps/storefront/src/modules/layout/templates/footer/index.tsx`) with single-line `Luxe & Lace` serif wordmark, reassurance pill badges (`M-Pesa`, `Visa & Mastercard`, `Discreet parcels`), non-overlapping responsive columns with `overflow-x-clip`, and bottom dock clearance.

### Brand Logo Rollout, Top Bar & SideMenu Polish, Info Pages & 404 Update (2026-12-13)
- **Brand Assets & `<BrandLogo />`**:
  - Processed uploaded horizontal and stacked `Luxe & Lace` brand marks (`media_1797181218090_719fb9a7.jpg`, `media_1797181314413_c648ac65.jpg`) with luminance-to-alpha transparency (`#111111` dark ink & `#F7EFE6` cream ink) into `/apps/storefront/public/brand/{logo-horizontal-dark,logo-horizontal-light,logo-stacked-dark,logo-stacked-light}.png`, `512×512` `/apps/storefront/src/app/icon.png` (`#140E0C` square + cream stacked logo), multi-size `/apps/storefront/public/favicon.ico`, and `/apps/backend/static/brand/logo-horizontal-dark.png`.
  - Created `apps/storefront/src/modules/common/components/brand-logo/index.tsx` (`<BrandLogo variant="horizontal" | "stacked" tone="light" | "dark" />`) and replaced wordmarks across `nav/index.tsx`, `side-menu/index.tsx`, `footer/index.tsx`, `(checkout)/layout.tsx`, `app/not-found.tsx`, `app/[countryCode]/(main)/not-found.tsx`, and `apps/backend/src/admin/components/luxe-wordmark.tsx`.
- **Top Bar & SideMenu Polish**:
  - Updated `apps/storefront/src/modules/layout/templates/nav/index.tsx` with distinct desktop nav pills (`Shop` -> `/store`, `New Arrivals` -> `/store?sortBy=created_at`, `Lookbook` -> `/#lookbook-stage`), `User` icon on `Account`, balanced 3-slot mobile bar with 44px touch targets, and centered `<BrandLogo />`.
  - Updated `apps/storefront/src/modules/layout/components/side-menu/index.tsx` with a `Menu` icon trigger, `<BrandLogo />` drawer header, `size-11` close target, and quick `Shipping` / `Returns` / `Contact` links.
- **Populated Missing/Empty Pages & `not-found`**:
  - Redesigned `apps/storefront/src/modules/policies/templates/index.tsx` (`PolicyPage` with `bg-canvas`, breadcrumb, serif `H1`, elevated `rounded-card` content panel, and cross-link guide strip).
  - Populated `/shipping` (`getStoreShippingPolicy` live methods + threshold + discreet parcel notes), `/returns` (eligibility, hygiene seal notice, `Account -> Orders` flow, M-Pesa/Paystack refunds), `/privacy` (discreet data & payment handling + interactive `CookiePreferencesTrigger`), `/terms` (KES pricing, payment verification, delivery & hygiene terms), `/contact` (EAT support hours, order/shipping/returns/privacy quick links without fabricated contact details), plus both `not-found.tsx` routes.

### Contact Page Dummy Contacts, Google/Apple OAuth Wiring & Account UI/UX Overhaul (2026-12-13)
- **Contact Page (`apps/storefront/src/app/[countryCode]/(main)/contact/page.tsx`)**:
  - Added 3 direct support cards (`care@luxeandlace.co.ke`, `+254 700 123 456`, and `Westlands Commercial Centre, Ring Road Westlands, Nairobi, Kenya`) alongside EAT support hours and quick links.
- **Google & Apple OAuth Support (`medusa-config.ts`, `customer.ts`, Callback Route)**:
  - Updated `apps/backend/medusa-config.ts` to conditionally configure `@medusajs/medusa/auth` with `emailpass` plus `google` (`@medusajs/medusa/auth-google`, `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`/`GOOGLE_CALLBACK_URL`) and `apple` (`@medusajs/medusa/auth-oidc` against `https://appleid.apple.com`, `APPLE_CLIENT_ID`/`APPLE_CLIENT_SECRET`/`APPLE_CALLBACK_URL`).
  - Added `formatAuthError`, `getAvailableOAuthProviders`, and `initiateOAuthLogin` in `apps/storefront/src/lib/data/customer.ts`, plus `apps/storefront/src/app/[countryCode]/(main)/account/oauth/callback/[provider]/route.ts` handling `GET` (Google) and `POST` (`form_post` Apple), linking/creating customer records, setting auth token cookie, and transferring active cart.
- **Shared Modal & Auth / Account Experience Overhaul**:
  - Fixed `apps/storefront/src/modules/common/components/modal/index.tsx` (`bg-black/55 backdrop-blur-sm`, `max-h-[88dvh]` scrollable body, pinned header/footer, `bg-surface` token card).
  - Created `apps/storefront/src/modules/account/components/oauth-buttons/index.tsx` and redesigned `login-template.tsx`, `login/index.tsx`, `register/index.tsx` with `<BrandLogo />`, Sign in / Create account tabs, Google & Apple pills, clearer error messages, and corrected `/privacy` + `/terms` links.
  - Upgraded `account-layout.tsx`, `account-nav/index.tsx`, `overview/index.tsx` (now visible on mobile too with progress bar & KPI cards), `profile/page.tsx`, `account-info/index.tsx`, `data-deletion-request/index.tsx`, `addresses/page.tsx`, `add-address.tsx`, `edit-address-modal.tsx`, `orders/page.tsx`, `order-overview/index.tsx`, `order-card/index.tsx`, and `transfer-request-form/index.tsx` using `docs/design-spec.md` warm editorial tokens while preserving all E2E `data-testid`s.

### Track Order Map, Search Overhaul, Floating WhatsApp Concierge & Admin WhatsApp Alerts (2026-12-13)
- **Interactive Track Order Route Map**:
  - Created `apps/storefront/src/modules/order/components/tracking/route-map.tsx` (`OrderTrackingMap`) rendering a `#140E0C` Kenya delivery route card (`Westlands Hub, Nairobi` -> `Courier Transit Hub` -> dynamic destination city/street), progress-animated SVG route path matched to `shipment.status`, interactive 5-stage pin selector with milestone timestamps/descriptions, ETA & discreet-parcel pills, and external Google Maps area lookup.
  - Updated `apps/storefront/src/modules/order/components/tracking/index.tsx` and `order-details-template.tsx`, and added `*shipping_address` to `retrieveOrder` `fields` in `apps/storefront/src/lib/data/orders.ts` so customer delivery addresses always load for both the tracking map and shipping summary.
- **Search Overhaul**:
  - Added `resolveBackendUrl()` + `skip` pagination support in `apps/storefront/src/lib/search-client.ts` (fixes LAN/mobile browser requests to `:9002`), added `apps/storefront/src/lib/search-query.ts` (`buildProductSearchRequest`, `SEARCH_PAGE_SIZE = 12`, `POPULAR_SEARCH_TERMS`), and upgraded `apps/storefront/src/app/[countryCode]/(main)/search/page.tsx` + `apps/storefront/src/modules/search/components/search-experience/index.tsx` with `nuqs`-synced Sort (`Relevance`, `Price: Low to High`, `Price: High to Low`, `Newest arrivals`), `On sale` filter pill, live Meilisearch `category` facet chips, quick suggestion pills, responsive 2–4 column editorial cards, and `Load more pieces` pagination.
- **Storefront Floating WhatsApp Concierge**:
  - Extended `apps/backend/src/data/luxe-storefront-settings.ts` and `apps/storefront/src/lib/data/storefront-settings.ts` with defaulted `whatsapp_concierge` and `whatsapp_admin_alerts` schemas.
  - Created `apps/storefront/src/modules/layout/components/whatsapp-floating-button/index.tsx` and mounted it in `apps/storefront/src/app/[countryCode]/(main)/layout.tsx` above the mobile bottom dock with page-context-aware prefilled `wa.me` prompts, `Size & fit`, and `Track parcel` actions.
- **Admin WhatsApp Alerts & Console**:
  - Created `apps/backend/src/lib/luxe-whatsapp-alerts.ts` (sends via WhatsApp Cloud API when `WHATSAPP_ACCESS_TOKEN` & `WHATSAPP_PHONE_NUMBER_ID` are set, or records rolling 50 alerts in `whatsapp-alert-log` with `wa.me` fallback), authorized `/admin/whatsapp-alerts` under `storefront_settings` in `route-policy.ts`, added `GET /admin/whatsapp-alerts` + `POST /admin/whatsapp-alerts/test`, wired automatic alert triggers into `luxe-order-placed-email.ts`, `luxe-payment-updated-email.ts`, `luxe-return-requested-email.ts`, `luxe-shipment-updated-email.ts`, and `data-deletion-requests/route.ts`, and built `apps/backend/src/admin/routes/whatsapp-alerts/page.tsx` with quick-nav shortcut in `luxe-admin-ui.tsx`.

### AI Shopping Stylist, Sandbox/Live Adapters & Developer-Only Security Filter (2026-12-13)
- **Developer-Only Security Filtering Layer**:
  - Created `apps/backend/src/lib/luxe-ai-security.ts` (`inspectAiTextInput`, `inspectTryOnImageUpload`, `recordSecurityIncident`, `listSecurityIncidents`, `verifyDeveloperSecurityKey`) blocking prompt injection, SQLi/script payloads, minor/underage terms, missing 18+ self-photo consent, oversized files (>6 MB), and spoofed non-image magic bytes before any AI model call.
  - Raw try-on uploads are processed strictly in memory (`0s` disk retention); redacted security incidents auto-purge after `24 hours` and are readable only via `GET /internal/ai-security/audit` (`apps/backend/src/api/internal/ai-security/audit/route.ts`) using timing-safe `x-luxe-dev-security-key` (`LUXE_DEVELOPER_SECURITY_KEY`), inaccessible to Admin users and storefront clients.
  - Added Vitest suite `apps/backend/tests/luxe-ai-security.test.ts` (`7` tests).
- **AI Shopping Assistant & Virtual Try-On Backend (`POST /store/ai/chat`, `POST /store/ai/try-on`)**:
  - Created `apps/backend/src/lib/luxe-ai-chat.ts` grounded against live Medusa published catalog + KES `calculated_price` + stock inventory, supporting combined bra sizes (`Band` + `Cup`) and preferring in-stock variants, with live Gemini (`GEMINI_API_KEY`) and deterministic sandbox adapters.
  - Created `apps/backend/src/lib/luxe-ai-tryon.ts` supporting configured external image-model providers (`TRYON_IMAGE_API_URL`, `TRYON_IMAGE_API_KEY`) and deterministic sandbox reference previews behind `bodyParser: { sizeLimit: "10mb" }` in `middlewares.ts`.
- **Storefront AI Stylist Drawer (`ai-chat.ts`, `ai-stylist-drawer/index.tsx`)**:
  - Added server actions `sendAiChatMessage`, `addAiSelectionToBag`, `saveAiOrderDetails`, and `submitAiTryOn` in `apps/storefront/src/lib/data/ai-chat.ts`.
  - Built `apps/storefront/src/modules/ai-chat/components/ai-stylist-drawer/index.tsx` and mounted it in `(main)/layout.tsx`: full in-chat Color/Size/Quantity selection + live bag additions, Virtual Try-On consent + photo upload panel, and pre-checkout Delivery Details confirmation linking straight to `/[countryCode]/checkout?step=delivery` outside chat.

### Admin Portal Responsive Overhaul & Unified UX Across All 14 Routes (2026-12-13)
- **Sidebar Ranking & Shared Header Primitives**:
  - Updated `apps/backend/src/admin/components/luxe-admin-ui.tsx`: added `SETTINGS_WORKSPACE_TABS` (`/settings/team-access`, `/settings/storefront`, `/settings/marketing`), hid `ADMIN_OPERATIONS_LINKS` quick-nav pill strip on `<640px` (`hidden sm:flex`) where mobile bottom dock + drawer already handle navigation, and added `shrink-0 whitespace-nowrap` badge styling and `p-3.5 sm:p-4` / `text-xl sm:text-2xl` sizing in `LuxeMetricCard`.
  - Standardized `defineRouteConfig({ label, rank })` across all 7 top-level Admin routes (`luxe-dashboard` `rank: 1`, `shipments` `rank: 2`, `looks` `rank: 3`, `content-blocks` `rank: 4`, `reviews` `rank: 5`, `whatsapp-alerts` `rank: 6`, `marketing` `rank: 7`) so `Store overview` leads the desktop & mobile navigation.
- **Dashboard, Shipments & Looks Immediate Usability**:
  - Updated `apps/backend/src/admin/routes/luxe-dashboard/page.tsx`: switched KPI grid to `grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4`, added `WhatsApp concierge & alerts` (`/whatsapp-alerts`) and `Storefront settings` (`/settings/storefront`) cards to `DAILY_TASKS`, and added `pb-24 sm:pb-6`.
  - Updated `apps/backend/src/admin/routes/shipments/page.tsx`: auto-selected the latest order (`ordersQuery.data[0].id`) on initial load when no order is selected, and replaced `"Choose an order on the left"` with order-aware empty states (`"No delivery milestones yet"` when an order is active, `"Choose an order"` otherwise).
  - Updated `apps/backend/src/admin/routes/looks/page.tsx`: auto-selected `looks[0].id` when not creating a new look so the editor populates immediately instead of showing an empty right pane.
- **Mobile Badges, Scrollable Tables & Unified Settings Workspaces**:
  - Updated `apps/backend/src/admin/routes/whatsapp-alerts/page.tsx`: shortened header badge to `"Cloud API live"` / `"Sandbox mode"` so it fits cleanly on `390×844` viewports, moving the `WHATSAPP_ACCESS_TOKEN` & `WHATSAPP_PHONE_NUMBER_ID` guidance into the Admin Alerts section subtitle.
  - Updated `apps/backend/src/admin/routes/marketing/page.tsx`: added `min-w-0` grid/container bounds (`w-full max-w-full overflow-x-auto` table wrappers, `w-full max-w-full` file input) so narrow mobile cards and tables stay aligned with `0px` viewport overflow.
  - Unified `apps/backend/src/admin/routes/settings/team-access/page.tsx`, `apps/backend/src/admin/routes/settings/storefront/page.tsx`, and `apps/backend/src/admin/routes/settings/marketing/page.tsx` with `LuxePageHeader` + `LuxeSectionTabs` (`SETTINGS_WORKSPACE_TABS`) and responsive `overflow-x-auto` table wrappers, and added `pb-24 sm:pb-6` bottom dock clearance across all remaining Admin routes (`luxe-returns`, `luxe-payments`, `content-blocks`, `reviews`, `customer-data-deletion-requests`, `email-previews`).

### AI Stylist Chat — Piece 1: Motion, Live Bag Tray, Session Persistence & Swatch UX (2026-12-13)
- Updated `apps/storefront/src/lib/data/ai-chat.ts` with `getAiBagSnapshot`, `updateAiBagItemQuantity`, `removeAiBagItem`, and item-level `AiBagItem[]` / `AiBagSnapshot` returns from `addAiSelectionToBag`.
- Updated `apps/storefront/src/app/[countryCode]/(main)/layout.tsx` to hydrate `<AiStylistDrawer />` with initial Medusa cart items, subtotal, and cart/customer shipping defaults (`initialCustomer`).
- Upgraded `apps/storefront/src/modules/ai-chat/components/ai-stylist-drawer/index.tsx`:
  - Added `motion/react` drawer slide/backdrop transitions (`emil-design-eng` easing curves + `useReducedMotion()`), animated message bubbles, staggered typing dots, and tactile `whileTap` button feedback.
  - Added an expandable live bag tray (`data-testid="ai-bag-tray"`) supporting in-chat `-`/`+` quantity updates, item removal, KES subtotal, and checkout navigation, plus `Escape` close and body scroll lock.
  - Added `sessionStorage` conversation persistence across reloads plus a `"New chat"` reset button (`data-testid="ai-chat-reset"`).
  - Upgraded `AiProductCard` with `resolveColorHex` swatch dots and per-size stock indicators for the active colour, and pre-filled `AiOrderDetailsCard` from customer/cart defaults.

### AI Stylist Chat — Piece 2: Multi-Item Conversational Engine, Curated Looks & One-Tap Multi-Add (2026-12-14)
- Upgraded `apps/backend/src/lib/luxe-ai-chat.ts`:
  - Loaded published Shop the Look bundles (`loadPublishedLooks` via `LUXE_LOOKS_MODULE`), resolving curated looks and quoting bundle KES totals when requested.
  - Added `splitShoppingClauses` and upgraded `extractRequestedPreferences` to extract per-clause colour, normalized size (`34B` -> `34 / B`), and digit or word quantities (`two`..`five`) without confusing bra bands or KES prices for quantities.
  - Added FAQ intent handling (`resolveFaqReply`) for discreet packaging, Kenya delivery timelines/Pick-Up Mtaani, M-Pesa/Paystack checkout, and 7-day hygiene-seal returns.
  - Added `applyGeminiStructuredPicks` and updated the Gemini system instruction with `LOOKS_JSON` and per-item `{ handle, color, size, quantity }` validation against the live catalog.
- Added `apps/backend/tests/luxe-ai-chat.test.ts` (7 unit tests covering clause splitting, quantity/size extraction, multi-item matching, KES budget filters, curated looks, FAQs, and hallucination filtering).
- Added `addMultipleAiSelectionsToBag` in `apps/storefront/src/lib/data/ai-chat.ts` and `AiAddAllButton` (`data-testid="ai-add-all-to-bag"`) in `apps/storefront/src/modules/ai-chat/components/ai-stylist-drawer/index.tsx` for one-tap multi-piece bag additions.

### AI Stylist Chat — Piece 3: Upgraded Virtual Try-On Card & Backend Adapter Tests (2026-12-14)
- Upgraded `AiTryOnCard` in `apps/storefront/src/modules/ai-chat/components/ai-stylist-drawer/index.tsx`:
  - Added `motion/react` entrance transition, keyed reset when switching products, and an in-card colour swatch row (`data-testid="ai-tryon-color-picker"`) using `resolveColorHex`.
  - Replaced plain file input with a drag-and-drop photo zone + accessible `sr-only` input (`data-testid="ai-tryon-file"`), client-side JPEG/PNG/WebP & 6 MB validation, local photo preview card (`data-testid="ai-tryon-local-preview"`), and `"Remove"` reset (`data-testid="ai-tryon-clear"`).
  - Added animated security-scanning shimmer (`data-testid="ai-tryon-loading"`), live/sandbox mode badge, `0s retention` confirmation, and `"Try another photo"` control inside `data-testid="ai-tryon-result"`.
- Added `apps/backend/tests/luxe-ai-tryon.test.ts` (4 unit tests covering `runVirtualTryOn` sandbox fallback, live provider `preview_url`, live provider `image_base64` PNG conversion, and HTTP 503 resilience).

### AI Stylist Chat — Piece 4: Permanent Playwright E2E Suite (2026-12-14)
- Created `tests/e2e/phase6-ai-stylist.spec.ts` covering 3 scenarios across both `mobile` (`390×844`) and `desktop` (`1440×900`) projects (`6` total tests):
  1. Developer-only `/internal/ai-security/audit` isolation (`403` unauthenticated & admin JWT), `422` prompt-injection and minor-safety API blocks, mobile FAB positioning above `whatsapp-fab-button`, and UI security-error feedback.
  2. Multi-item conversational shopping (`1 black seamless bra and 2 cocoa seamless panties`), one-tap `ai-add-all-to-bag` (`3 pieces`), live expandable bag tray (`ai-bag-tray`) quantity increment (`4 pieces`), discreet-packaging FAQ reply, `Escape` key dismissal, `sessionStorage` reload persistence, and `"New chat"` reset (`ai-chat-reset`).
  3. Virtual Try-On colour switcher (`ai-tryon-color-picker`), local photo preview (`ai-tryon-local-preview`), clear/re-upload (`ai-tryon-clear`), 18+ consent upload (`ai-tryon-result` with `0s retention`), and pre-checkout order details confirmation (`/checkout?step=delivery`).

### Live Gemini Activation & Developer Security Key Setup (2026-12-14)
- Configured `.env` (and placeholders in `.env.example`) with a generated 32-byte random hex `LUXE_DEVELOPER_SECURITY_KEY`, `GEMINI_CHAT_MODEL=gemini-3.5-flash-lite`, and `GEMINI_TRYON_MODEL=gemini-2.5-flash-image`.
- Updated `apps/backend/src/lib/luxe-ai-chat.ts` to use `GEMINI_CHAT_MODEL` (defaulting to `gemini-3.5-flash-lite`, since `gemini-2.5-flash` returned `404 NOT_FOUND` on the Google AI Studio key) with `AbortSignal.timeout(8000)`, enriched Kenya boutique policy context (`systemInstruction`), and automatic fallback to `buildSandboxChatResponse`.
- Updated `apps/backend/src/lib/luxe-ai-tryon.ts` to invoke Gemini image generation (`GEMINI_TRYON_MODEL`, `AbortSignal.timeout(12000)`, `responseModalities: ["IMAGE", "TEXT"]`) with shopper photo + reference product thumbnail `inlineData` parts and automatic fallback to `sandbox_preview` when billing/quota (`429`) or provider errors occur.
- Updated `apps/backend/tests/luxe-ai-tryon.test.ts` (6 tests) and `tests/e2e/phase6-ai-stylist.spec.ts` (`20_000ms` chat assertion waits).

### Luxe AI Branding, Animated Logo "A" Swatches & Progressive Streaming (2026-12-14)
- Created `apps/storefront/src/modules/ai-chat/components/luxe-ai-mark.tsx` (`LuxeAiLogoMark`) reproducing the ornate lace-floral **"A"** from the LUXE & LACE logo in SVG with `"static"`, `"draw-once"` (colour swatch pick), and `"draw-loop"` (thinking/streaming) `motion/react` `pathLength` animations honoring `useReducedMotion()`.
- Updated `apps/storefront/src/modules/ai-chat/components/ai-stylist-drawer/index.tsx`:
  - Renamed UI copy and accessible labels to **Luxe AI**, replacing `Sparkles` in the FAB and drawer header with `LuxeAiLogoMark`.
  - Replaced circular colour swatch dots in `AiProductCard` and `AiTryOnCard` with miniature `LuxeAiLogoMark` badges tinted to each swatch hex (`isLightHexColor` contrast backing) that animate forming on selection (`mode="draw-once"`).
  - Replaced typing dots with `<LuxeAiLogoMark mode="draw-loop" />` (`"Luxe AI is styling your reply…"`) and added smooth Gemini-style word-boundary progressive streaming (`startStreamingReply`, `22ms` ticks) followed by staggered product-card and quick-reply reveals.
- Updated `tests/e2e/phase6-ai-stylist.spec.ts` (`domcontentloaded`, `dismissCookies` visible wait up to `3s`, exact `"Try on"` selector).

### Vercel & GitHub Deployment Readiness (2026-12-14)
- Updated `apps/storefront/src/lib/util/env.ts` (`getBaseURL`) to resolve `NEXT_PUBLIC_BASE_URL`, then `VERCEL_PROJECT_PRODUCTION_URL`, then `VERCEL_URL` (HTTPS), falling back to `http://localhost:8000`.
- Created `apps/storefront/vercel.json` (`framework: "nextjs"`) for Vercel monorepo detection with Root Directory `apps/storefront`.
- Updated `apps/storefront/.env.example` with all required/optional Vercel environment variables (`NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY`, `NEXT_PUBLIC_MEDUSA_BACKEND_URL`, `NEXT_PUBLIC_DEFAULT_REGION`, `NEXT_PUBLIC_BASE_URL`, `REVALIDATE_SECRET`, `MEDUSA_CLOUD_S3_HOSTNAME`, `MEDUSA_CLOUD_S3_PATHNAME`).
- Hardened `.gitignore` with `**/.medusa/`, `*.log`, and generated test media upload patterns under `apps/backend/static/`.
- Created `docs/DEPLOY-VERCEL-GITHUB.md` documenting GitHub import (`exoin/luxe`, branch `main`), persistent Medusa backend setup (`apps/backend`), Vercel env variables, and post-deploy smoke checks.
