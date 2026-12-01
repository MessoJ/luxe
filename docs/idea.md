## 1. Architecture & Open-Source Stack (Borrow, Don't Rebuild)
Use **Medusa v2** (`v2.14+`, MIT license) as the headless commerce core and monorepo foundation (`create-medusa-app` now scaffolds the Medusa backend, PostgreSQL schema, Admin dashboard, and Next.js storefront in one workspace). It gives you production inventory reservations, multi-currency regions, promotions, webhooks, and rollback-safe workflows out of the box—eliminating the #1 source of backend hallucinations.

**UI Inspiration / Feature** | **Open-Source Package / Reference to Import** | **Role in Storefront**

**Core Backend, Cart, Orders, Admin** | **Medusa v2** (`@medusajs/medusa` + `@medusajs/js-sdk`) | Products, 2D variants, pricing, checkout, fulfillment, admin UI

**Catwalk Hero + PDP Gallery** (Imgs 7, 9, 10) | **Embla Carousel** + **shadcn/ui Carousel** + **Motion** | Depth-of-field lookbook scrub bar (`01..06`), synced PDP thumbnails, `3/8` counter

**"In This Look" Set Drawer** (Img 8) | **Medusa Bundled Products Recipe** (`medusajs/examples/bundled-products`) + **Vaul** (shadcn Drawer) | Multi-piece lingerie sets with independent size selection per piece (e.g., Bra `34C` + Brief `M`) and bundle pricing

**Search, Facets & History** (Imgs 1, 2) | **`@rokmohar/medusa-plugin-meilisearch`** + **`nuqs`** | Instant full-text search, URL-synced filters (`Size`, `Color`, `Price`, `Sort`), zero stale state

**Live Order Tracking Map** (Img 1) | **MapLibre GL JS** (`react-map-gl/maplibre`) + **Protomaps Light** style | Light-mode vector map, GeoJSON delivery polyline, rider & destination pins (zero Maps API lock-in)

**Order Status Notch Widget** (Img 3) | Custom lightweight React + SVG Bezier arc + **Medusa Order Webhooks** | Dynamic dark notched status card driven strictly by real fulfillment state

**Payments** | **Medusa Stripe**, **`medusa-v2-paystack-payment-plugin`**, **`medusa-payment-mpesa`** | Pluggable cards + mobile money via Medusa's Payment Module interface

**AI Fit & Size Stylist** (Img 6) | **Vercel AI SDK** (`ai`) + Zod tool calls against Medusa Catalog API | Grounded bra/size finder that queries real stock—never invents SKUs

### Design Conflict Resolution (Lock This Before Phase 1)
Your screenshots include **four different bottom navigation bars** (frosted 4-icon bar in Img 2, dark dual-pill in Img 4, soft light expanded-pill + black circle CTA in Img 5, and dark pill + glowing AI orb in Img 6). Feeding all four to an agent will produce inconsistent navigation across routes. Pick **one canonical dock**:

- **Recommended fusion:** Use **Img 5's light soft-pill dock** (`Home` active expanded white pill, `Search`, `Saved`, `Profile`) paired with **Img 6's separated right pill** switching contextually between **Bag (with count badge)** on catalog pages and **Fit AI** trigger on PDP/Browse.
- **Palette:** Warm editorial studio canvas (`#F7F5F2` / `#FFFFFF`), deep ink (`#111111`) for primary CTAs (Img 8, 10), and signature berry-rose (`#E11D48`) for active order routes, discount tags, and wishlist states (Img 1, 2).

## 2. Anti-Hallucination Rules & Skill Routing (`AGENTS.md`)
Place a strict `AGENTS.md` (or `CLAUDE.md`) in the repo root before running Phase 0. Coding agents hallucinate when they lack concrete contracts, invent fake JSON arrays to "make the UI look full," or skip checking real library docs.

### Hard Constraints to Put in `AGENTS.md`

1. **Zero Hardcoded Commerce Data:** Ban static `mockProducts`, `dummyOrders`, hardcoded prices, hardcoded review scores, or fake courier coordinates inside `apps/storefront`. Every screen must read from Medusa Store API / Meilisearch / PostgreSQL seed data. Enforce with a CI grep gate (`scripts/check-no-mocks.sh`).
2. **Contract-First Types:** Never guess Medusa response shapes. Use `@medusajs/types` and `@medusajs/js-sdk` types directly, validated at route boundaries with **Zod**.
3. **Import-First Policy:** Before writing any UI primitive (drawer, modal, tabs, carousel, tooltip, toast, dropdown, map), check installed `shadcn/ui`, `embla-carousel`, `vaul`, `nuqs`, and `maplibre-gl`. Custom re-implementations are rejected.
4. **Skill Invocation Matrix:** Explicitly tell your agent *which* of your installed skills to load at each stage:

- *UI / Layout / Responsive Polish:* Invoke your frontend/UI design & React/Next.js best-practices skills before writing components.
- *Database / Migrations / Auth / Payments:* Invoke your backend/security/PostgreSQL skills before writing custom Medusa modules or webhooks.
- *Verification:* Invoke your Playwright/browser-testing/debugging skills at the end of every phase to visually inspect mobile (`390×844`) and desktop (`1440×900`) viewports against the saved reference screenshots.
5. **No Silent Stubs:** If an API key or external webhook (e.g., carrier GPS or payment sandbox) isn't configured yet, implement a real **sandbox adapter module** behind the exact production interface (e.g., `FulfillmentTrackingProvider`), never inline fake timeouts in React components.

## 3. Lingerie & Apparel Domain Requirements (What Agents Miss)
General e-commerce templates break on intimate apparel. Bake these into the Phase 1 data model so they aren't retrofitted later:

- **2D Size Matrix:** Support both standard apparel sizes (`XS–XXL`) and bra matrices (`Band: 30–44` × `Cup: A–G`) via Medusa Product Options + Variant metadata, with automatic cross-filtering (selecting Band `34` immediately disables out-of-stock Cups).
- **Mix-and-Match "Complete the Look" Sets:** A customer buying a 2- or 3-piece lingerie set (Img 8) almost always wears different top and bottom sizes. Model looks using Medusa's `Bundle` + `BundleItem` custom module linked to `Product` so the cart validates inventory per individual SKU while applying bundle pricing.
- **Interactive Size & Sister-Size Guide:** Modal on PDP (Img 7's `Size guide` link) converting underbust/bust measurements (`cm`/`in`) to UK/US/EU sizes and suggesting sister sizes when an exact SKU is out of stock.
- **Hygiene & Return Policy Enforcement:** Product metadata flag (`hygiene_sealed: boolean`) that surfaces a clear notice on PDP/checkout and automatically restricts self-service return eligibility for unsealed bottoms/lingerie.
- **Discreet Packaging & Billing Descriptor:** Checkout toggle (`discreet_packaging: true` by default) stored on Medusa Cart/Order metadata, reflected on packing slips and order confirmation emails.
