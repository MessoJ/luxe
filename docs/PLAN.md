# Lingerie & Clothing Store: Agent Build Plan (v2)

Companion files: `docs/design-spec.md`, `docs/decisions.md`, `docs/owner-inputs/`, `docs/inspo/`, `AGENTS.md`, `docs/verification-log.md`. The repo copy of `docs/PLAN.md` is the source of truth; this document mirrors it.

What changed from v1: admin APIs ship with each module and custom admin screens ship in the phase named for them; a dedicated Phase 6 covers roles, on-site promotions, paid-ad tracking (Meta, TikTok, Google) and cookie consent; hardening is Phase 7; the AI stylist and live map are Phase 8; policies live in `docs/decisions.md`; the reference list matches the screenshots that exist.

## 0. Decisions

| Decision | Value |
| --- | --- |
| Brand name | Luxe & Lace |
| Launch country / currency | Kenya / KES, prices tax-inclusive |
| Payments | Paystack (cards) now. M-Pesa Daraja STK Push is built in Phase 5; owner starts the Safaricom Daraja shortcode and go-live approval now because it has lead time |
| Delivery | Nairobi riders, Pick-Up Mtaani, Fargo Courier. Status timeline in v1; no live map until a rider GPS source is confirmed |
| Product photography | Owner-supplied or licensed. Reference screenshots are layout references only |
| Accent colour | Confirmed rose `#E11D48` |
| Editorial serif | One open-licensed web serif loaded with `next/font` (owner picks, for example Fraunces or Cormorant). No Apple font files: Apple New York only exists on Apple devices |
| Ad platforms | Meta, TikTok, Google (Ads and GA4) |
| Cookie consent | Banner required; no tracking before consent |
| Hosting | Medusa backend, Postgres, Redis and Meilisearch on a container host; storefront on Vercel; regions close to Kenya (verify what each host offers). Appwrite is not used. Decision needed before Phase 7 |
| Staff roles | Owner, Staff, Support. Owner has full access; Staff manages catalog, inventory, fulfilment and operational orders; Support views customers and orders and adds notes but cannot change catalog, settings, roles or payment configuration, or issue refunds. Confirm in Phase 6 |
| Tax | VAT registration and rate: TBD (accountant). KRA eTIMS decision: TBD |
| Paystack business name | Currently shows a name that reveals the business. Owner registers a store-specific neutral name and checks the M-Pesa statement descriptor before launch |

The agent must not start a phase while any row that phase depends on is TBD. It asks instead.

### Owner-approved inputs (do not add or fabricate)

- The approved catalog: exactly 15 products, seven categories, variants, SKUs, KES prices, compare-at prices, hygiene flags, stock exceptions, images in `assets/seed-media/`.
- The Nairobi dispatch location, four Kenya delivery zones, seven shipping options with rates, cutoffs and free-shipping rule, and the checkout fields per method.
- Looks 01 to 03 and promotions WELCOME10, PANTY3PACK and FESTIVE15 (inactive until dates are set), stored in `docs/owner-inputs/looks-and-promotions.md`.

### Policies (single source: `docs/decisions.md`; legal review before launch)

- **Returns:** request within 14 days of delivery; items unused with labels attached; hygiene-sealed items returnable only with the seal intact; wrong or defective items handled separately with no return-shipping charge; refund to the original payment method after inspection.
- **Reviews:** only customers with a delivered order of that product; pre-moderation; one review per customer per product; rating 1 to 5 plus fit feedback. No fake reviews in production; development-only fixtures stay out of production seeds.
- **Search history:** logged-in customers: last 10 queries, 90-day rolling retention, delete one or clear all, removed with the account. Guests: browser storage only, never sent to the server. Analytics: anonymous query counts only, 12 months.

## 1. Principles (the anti-hallucination contract)

1. **Borrow, don't rebuild.** Commerce logic comes from Medusa v2. UI primitives come from shadcn/ui, Embla, Vaul, nuqs. The admin is the stock Medusa Admin extended through the Admin SDK.
2. **No invented facts.** Package names, versions and APIs are verified before use. Response shapes come from `@medusajs/types` and `@medusajs/js-sdk`, validated with Zod at boundaries.
3. **No hardcoded commerce or marketing data.** Products, prices, stock, reviews, order status, tracking, banners and ad IDs come from Medusa, Meilisearch or PostgreSQL. Sandbox integrations are real adapters behind the production interface.
4. **Vertical slice first.** A working purchase path exists by the end of Phase 2.
5. **Gates are evidence, not claims.** A phase is done only when the agent pastes the actual command output for every exit-gate item. A test script that runs zero tests must fail, never pass.
6. **One phase per session and branch.** Never start Phase N+1 until Phase N's gate passes and the owner says GO.
7. **Admin travels with the feature.** Every module ships its admin APIs with tests. Custom admin screens ship in the phase named for them, never later than Phase 6. If staff cannot manage it, the feature is not launch-ready.
8. **Tests assert real values.** Playwright asserts that on-screen values equal Store API values from the seeded database. `scripts/check-no-mocks.sh` is a secondary guard only.
9. **The agent does not edit this plan.** It proposes changes in `docs/PLAN-CHANGES.md` and waits for approval.

### Verification log (mandatory)

Before adding any dependency, the agent appends a row to `docs/verification-log.md`: package, exact version installed, npm publisher, last release date, Medusa v2 compatibility evidence, and the docs URL used. Unverifiable packages are rejected. Pin whatever actually installs; do not trust version claims from this plan.

## 2. Stack

| Need | Use |
| --- | --- |
| Commerce core, cart, orders, inventory, promotions | Medusa v2, scaffolded with `create-medusa-app` |
| Admin | Medusa Admin extended with the Admin SDK (custom routes and widgets). No separate admin app |
| Storefront | Next.js (App Router), Tailwind v4, shadcn/ui |
| Carousels and lookbook rail | `embla-carousel-react` and `motion` |
| Drawers and sheets | Vaul via shadcn Drawer (mobile) and Sheet (desktop) |
| URL-synced filters | `nuqs` |
| Search and facets | Meilisearch and its Medusa plugin (verify first) |
| Bundles and looks | Medusa bundled-products recipe extended with look metadata |
| Payments | Medusa Payment Module: Paystack provider; custom M-Pesa Daraja provider |
| Fulfilment and tracking | Manual fulfilment provider, custom Shipment Tracking module, authenticated courier webhooks |
| Consent and tracking | Custom Consent module; Meta Pixel and Conversions API, TikTok Pixel and Events API, GA4 and Google Ads tags with Google Consent Mode (verify each against current official docs) |
| Media | Medusa file provider on S3 or Cloudflare R2 |
| Tests | Vitest (backend), Playwright (E2E) |
| Ops | Docker Compose (Postgres 16, Redis, Meilisearch), Sentry, structured JSON logs |

## 3. Design contract

Screenshots in `docs/inspo/` are cropped clean (no Instagram chrome) and named by content. `docs/design-spec.md` holds the tokens; components use only tokens. The rose accent is confirmed; other colours are estimates until the owner approves them.

| Reference file | What to take from it |
| --- | --- |
| `search-history-and-track-order` | Search screen with history chips and recommended rows. Track order layout: status headline, ETA and order chip, four-step progress, courier card, full-width confirm button. Use the timeline, not the map |
| `product-tile-before-after` | Product tile target (the After): heart, discount badge, circular quick-add plus, name, price with compare-at, rating |
| `catalog-grid-filters` | Search field, horizontal filter pills, result count, 2-column grid, frosted floating dock with cart badge |
| `pdp-size-grid-fix` | Size grid with struck-through unavailable sizes, delivery and returns strip, sticky Add to bag |
| `pdp-before-after` | Target is the After: compare-at with percent-off pill, labelled colour swatches, filled selected size, sticky bar |
| `order-status-notch-card` | Dark notched status card with progress arc and View Details |
| `nav-ai-orb` | Floating dock: left pill with active expanded item, separate right pill |
| `lookbook-mobile` | Centered sharp model, blurred neighbours, numbered rail with pause control, In this look list, Add full look to bag bar |
| `hero-benefit-second` | Hero copy pattern: lead with the product, benefit line second |

Where no reference exists (desktop layouts, cart, checkout, confirmation, hotspots), the agent proposes a layout from the tokens and waits for owner approval. It never invents a reference or product photos.

**Navigation (one system):** mobile uses a frosted floating dock with a left pill (Home, Search, Saved, Profile, active item expanded) and a separate right pill (Bag with live count badge). Desktop uses a top header with the same destinations. Page content reserves bottom space for the dock.

## 4. Lingerie and apparel domain requirements

- **Size matrices.** Apparel sizes (XS to XXL) and bras (Band x Cup) via Product Options plus variant metadata. Selecting a band disables cups that are out of stock.
- **Sets with per-piece sizes.** Each piece has its own size; stock is validated per SKU; the bundle price applies.
- **Size guide.** PDP modal converting underbust and bust measurements to UK, US and EU sizes, with sister-size suggestions.
- **Hygiene.** Product flag `hygiene_sealed`. PDP and checkout show a notice; returns of opened hygiene items are restricted.
- **Discreet packaging and billing.** Checkout option on by default, stored on cart and order metadata, shown on the packing slip. Neutral payment descriptor.
- **Reviews with fit feedback.** Verified purchase, rating 1 to 5, fit: runs small, true to size, runs large.
- **Privacy.** Wishlist, search history and order data are sensitive in this category. Minimal logging, no PII in client logs, a data-deletion path. Ad and analytics events avoid lingerie product names where possible.

## 5. Phases

Every phase lists admin deliverables. They are part of its exit gate. Admin APIs ship with each module; custom screens ship in the phase named.

### Phase 0: Foundations and guardrails

**Actions**

- Scaffold the monorepo with `create-medusa-app` (backend, admin, Next.js storefront).
- `docker-compose.yml` for Postgres 16, Redis, Meilisearch; env template naming every variable.
- Clean `docs/inspo/`; write `docs/design-spec.md` with tokens.
- Add `AGENTS.md`, `docs/verification-log.md`, ESLint, `tsc --noEmit`, Vitest, Playwright (390x844 and 1440x900), `scripts/check-no-mocks.sh`.
- No third-party tracking scripts exist before Phase 6.

**Admin deliverables:** stock Medusa Admin boots and the owner can log in.

**Exit gate:** `docker compose up -d`; `medusa db:migrate`; backend health returns 200; storefront loads with zero console errors; admin login works; lint, typecheck and an empty Playwright run pass in CI.

### Phase 1: Backend core, catalog and seed

**Actions**

- Regions, currency, tax region, shipping options, stock locations.
- Product model: apparel and bra options, `hygiene_sealed`, compare-at pricing.
- Looks module adapted from the bundled-products recipe (look number, hero image, subtitle, hotspot coordinates).
- Custom modules with admin API routes and tests: Reviews, Wishlist, Search History. All writes go through workflows.
- Meilisearch plugin (verified) indexing products, categories, sizes, colours, prices.
- Deterministic, idempotent seed: the exact owner-approved catalog, shipping and stock, plus the approved Looks and promotions from `docs/owner-inputs/`.

**Admin deliverables:** Medusa's built-in admin manages products, options, variants, CSV import and export, orders, promotions and inventory. Custom module data is managed through tested admin APIs.

**Exit gate:** integration tests pass for product listing, variant filtering, bundle creation, a mixed-size bundle in the cart, and Meilisearch facets. Re-running the seed changes nothing.

### Phase 2: Vertical slice (browse to paid order)

**Actions**

- Minimal catalog page and PDP: gallery, labelled swatches, size grid with disabled sizes, size guide modal, hygiene notice, sticky Add to Bag.
- Server-persisted cart with live badge.
- Checkout: address with a controlled delivery-area dropdown, shipping method, discreet packaging, promo code, Paystack in test mode. The server verifies the payment with Paystack and compares amount and currency to the cart; completion never trusts a browser redirect alone.
- Order confirmation page. Refund-safe cancellation: cancelling a captured order refunds first; fulfilled orders use the returns flow.

**Exit gate:** Playwright (mobile and desktop) covers PDP, size selection, add to bag, reload persistence, promo, checkout, confirmation, and the order in admin. Out-of-stock variants are unselectable. Images load (`naturalWidth` above 0). On-screen values equal Store API values. Signed-webhook and idempotency tests pass.

### Phase 3: Search, facets and catalog grid

**Step 0:** apply design tokens globally, the dock and the shell restyle; owner approves screenshots before Step 1.

**Actions**

- Search screen: history chips per the policy above, live recommended rows with thumbnails and KES prices.
- Catalog grid: Sort, Size, Color, Price and Category pills synced to the URL with `nuqs`, result count, grid and list toggle, discount badges from compare-at, wishlist heart, ratings only when approved reviews exist, quick-add with a mini size sheet.

**Admin deliverables:** reindex button and index status; category management; anonymous top-search and zero-result report.

**Exit gate:** `Size=34C`, `Color=Black`, `Sort=price ascending` updates the URL, returns exactly the Meilisearch results, survives a hard reload, and quick-add updates the bag count with no layout shift. Wishlist persists. Lighthouse mobile Performance and Accessibility at least 90.

### Phase 4: Catwalk lookbook and Shop the Look

**Actions**

- Catwalk hero (Embla and motion) for the three approved looks: sharp centered model, blurred neighbours, numbered rail 01 to 03, pause and play, swipe; desktop layout proposed by the agent.
- Hotspot dots on the model; tap opens that piece. Hotspot coordinates come from the Looks module.
- In this look drawer: per-piece size pickers, real-time stock, live bundle price, Add full look to bag.
- Finalise the dock with the live cart count.

**Admin deliverables:** Looks screen: create and edit looks, upload cutouts, click the image to place and move hotspots, reorder, publish or unpublish, live preview.

**Exit gate:** Playwright scrubs the looks, picks different sizes per piece, adds the full look, reloads, and confirms both SKUs in the real cart at the bundle price. Moving a hotspot in the admin moves it on the storefront.

### Phase 5: Payments, shipping, accounts and order lifecycle

**Actions**

- Custom M-Pesa Daraja STK Push provider: initiate, callback verification, timeout and retry, idempotency. Sandbox through env vars; same interface in production.
- Neutral billing descriptor configured with Paystack and M-Pesa.
- Customer accounts: sign up and in, order history, saved addresses, wishlist, data deletion.
- Shipment Tracking module: stages (accepted, packing, dispatched, out for delivery, delivered), courier metadata, ETA, authenticated courier webhooks, admin simulator for local testing. Mtaani and Fargo milestone flows.
- Order status UI: notched status card and Track Order timeline. No map.
- Transactional emails with discreet wording and no product names in subjects.
- Returns flow honouring the hygiene rule.
- Tax: configure VAT once the accountant confirms; record the eTIMS decision.

**Admin deliverables**

- Order widget showing the `discreet_packaging` flag and the selected shipping method (launch blocker).
- Shipment screen: advance stages, edit courier and ETA, webhook history.
- Returns queue showing the hygiene decision with approve, refuse and refund.
- Payments screen: M-Pesa and card status, failed and pending payments, manual reconcile.
- Reviews moderation screen.
- Customer lookup and data-deletion request queue; email template previews.

**Exit gate:** end-to-end test pays by card (test) and by M-Pesa sandbox, fires webhook transitions to delivered, asserts the notched card and the tracking screen update, receives the emails, and completes a return on an eligible item while an unsealed hygiene item is refused. Each step is visible in the admin.

### Phase 6: Admin extensions, marketing and consent

**6a. Roles and audit.** Owner, Staff, Support. Verify what Medusa v2 provides and add thin custom checks where it falls short. Audit log of admin actions.

**6b. On-site promotions.** Content Blocks module: announcement bar, homepage hero slots, promo banners, with schedule, position, link target and draft or published state. Admin screens to list, create, edit, reorder, schedule and preview. Sale scheduling on compare-at pricing and promo codes.

**6c. Cookie consent.** Banner with accept, reject and per-category choices (essential, analytics, advertising); rejecting is as easy as accepting. Server-side consent records (timestamp, categories, policy version). With consent absent or declined, zero requests go to Meta, TikTok or Google tracking endpoints and no marketing cookies are set. Google Consent Mode defaults to denied. Legal adviser confirms launch-country requirements (Kenya Data Protection Act), recorded in `docs/decisions.md`.

**6d. Paid advertising.** Prerequisite: confirm Meta, TikTok and Google ad-policy eligibility for intimate apparel. Owner-only Marketing Settings: Meta Pixel ID and Conversions API token, TikTok Pixel ID and Events API token, GA4 ID, Google Ads conversion ID and label; secrets stay server-side; the agent asks for every ID and never invents one. One internal event layer (`ViewContent`, `AddToCart`, `InitiateCheckout`, `Purchase`) maps to each platform; verify event names in official docs. Browser events fire only with advertising consent. Server-side `Purchase` to Meta and TikTok is deduplicated by a shared event ID. Event payloads use product IDs and categories, not lingerie product names, and send no raw PII; no events from account, wishlist or order-history pages. UTM and click-ID capture (`fbclid`, `ttclid`, `gclid`) stored on cart and order metadata when consent allows. Admin report of orders and revenue by source and campaign; ad spend entered manually or by CSV.

**6e. Dashboard.** Sales by day, top products, low stock, abandoned carts, return rate, orders by status and by source.

**Exit gate**

- A Staff user cannot reach Owner-only screens; the audit log records every change.
- A banner scheduled in the admin appears on the storefront only inside its window.
- With consent declined: zero tracking requests and no marketing cookies. With consent accepted: the four events reach all three platforms with correct values. Changing the choice takes effect immediately.
- A `Purchase` carries the same event ID in browser and server calls with no duplicate.
- An order placed through a `?utm_source=` link shows that source in the admin report.
- Dashboard figures equal values computed directly from the database.

### Phase 7: Hardening and launch readiness

**Actions**

- Security: webhook HMAC verification, idempotency, rate limits on auth and search, CSP and security headers (CSP allows only consented tracking hosts), secrets and dependency audits, no PII in logs, admin 2FA for Owner and Staff.
- Performance: Next.js Image with responsive sizes and blur placeholders, WebP or AVIF, LCP under 2.5 s on throttled mobile. Tracking loads only after consent.
- Accessibility and SEO: keyboard and screen-reader pass on drawers, consent banner and size grid; structured data, sitemap, meta tags.
- Sentry, structured logs, automated Postgres backups, production Dockerfiles, deploy pipeline, rollback notes.
- Legal pages: privacy and cookie policy (every tracker by name), returns, terms, shipping.
- Full-journey Playwright suite plus an admin journey (create banner, update look, advance shipment, refuse a hygiene return).

**Admin deliverables:** admin user guide for the owner and staff; seeded demo admin account for the final walkthrough.

**Exit gate:** 100% green Playwright suite on both viewports; `scripts/check-no-mocks.sh` reports 0 hits; Lighthouse mobile Performance and Accessibility at least 90; backup restore tested once; launch checklist signed by the owner.

### Phase 8 (post-launch, optional)

- **AI Fit and Styling assistant** (Vercel AI SDK) with scoped tools `searchCatalog`, `getSizeRecommendation`, `checkVariantStock`. It links only to real in-stock SKUs, is rate limited, and stores no body measurements without consent. Admin: conversation review with personal data removed, and a kill switch.
- **Live map tracking** only if the owner operates riders who report GPS.
- **Ad-platform API reporting** once manual CSV becomes a burden.

## 6. Launch blockers carried forward

- Live webhook proof on staging: pay, close the tab before the redirect, confirm the order exists through the webhook.
- Return, review and search-history policies approved; VAT rate and registration confirmed; eTIMS decision recorded.
- Neutral Paystack business name and payment descriptor.
- Admin order widget (discreet packaging flag and shipping method).
- Safaricom Daraja go-live approval.
- Hosting decision, regions close to Kenya.

## 7. Coverage matrix

Every row needs a Playwright or Vitest test named in the repo before its phase closes.

| Capability | Phase | Verified by |
| --- | --- | --- |
| Catalog, variants, size matrices | 1, 2 | Vitest, Playwright |
| Seed idempotency | 1 | Vitest |
| Admin APIs for custom modules | 1 | Integration test |
| Cart persistence | 2 | Playwright |
| Card checkout (test), webhook and idempotency | 2 | Playwright, integration |
| Refund-safe cancellation | 2 | Integration test |
| Search, filters, URL state | 3 | Playwright |
| Wishlist and history | 3, 5 | Playwright |
| Lookbook, hotspots, set drawer | 4 | Playwright |
| Admin hotspot editor reflected on storefront | 4 | Playwright |
| M-Pesa and webhooks | 5 | Integration test |
| Accounts and data deletion | 5 | Playwright |
| Tracking and order status UI | 5 | Playwright |
| Admin: order widget, shipments, returns, reviews | 5 | Playwright |
| Emails | 5 | Integration test |
| Returns and hygiene rule | 5 | Playwright |
| Tax and invoicing | 5 | Vitest |
| Admin roles and audit log | 6 | Integration test |
| Banner scheduling | 6 | Playwright |
| Consent: no tracking before or after decline | 6 | Playwright |
| Meta, TikTok, Google events with correct values | 6 | Playwright |
| Server-side purchase dedupe | 6 | Integration test |
| UTM capture and campaign report | 6 | Playwright |
| Dashboard accuracy | 6 | Vitest |
| Security headers, rate limits, CSP versus trackers | 7 | Automated checks |
| Performance and accessibility | 7 | Lighthouse in CI |
| Backups and rollback | 7 | Manual drill |
