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
