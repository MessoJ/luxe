# Lingerie & Clothing Store: Agent Build Plan (v2)

Companion files: `docs/design-spec.md`, `docs/inspo/`, `AGENTS.md`, `docs/verification-log.md`.

What changed from v1: the admin is built per phase instead of at the end; a dedicated Phase 6 covers roles, on-site promotions, paid-ad tracking (Meta, TikTok, Google) and cookie consent; hardening is now Phase 7; the AI stylist and live map are Phase 8; the reference list matches the nine screenshots that actually exist.

## 0. Decisions to lock before dependent phases

| Decision | Value |
| --- | --- |
| Brand name | Luxe & Lace |
| Launch country / currencies | Kenya / KES |
| Primary payment | Paystack (card provider); M-Pesa is not yet confirmed |
| Delivery model | Third-party couriers with status webhooks. No live map in v1 |
| Product photography | Owner-supplied or licensed. Reference screenshots are layout references only |
| Accent colour | Confirmed rose `#E11D48` |
| Ad platforms | Meta, TikTok, Google (Ads and GA4) |
| Cookie consent | Yes: banner required; no tracking before consent |
| Hosting target | TBD; Vercel and Appwrite are under consideration. Phase 0 remains local/deployment-agnostic. |
| Editorial serif font | Apple New York is the reference; use a system serif stack and do not bundle Apple font files. Verify cross-platform rendering. |
| Admin staff roles | Customize Owner, Staff, Support. Proposed scope: Owner has full access; Staff manages catalog, inventory, fulfillment and operational orders; Support can view customer/order details and add support notes, but cannot change catalog, settings, roles, payment configuration or issue refunds. Confirm in Phase 6. |

The agent must not start a phase while any row that phase depends on is TBD. It asks instead. Hosting deployment and role permissions are deferred to the phases that need them; neither blocks local Phase 0 foundations.

### Phase 1 owner-supplied inputs

Owner-supplied Phase 1 data:

- The owner supplied an approved catalog of exactly 15 products, seven categories, product details, images, SKUs/variants, KES prices, compare-at prices, hygiene flags, and stock exceptions. Do not add or fabricate products.
- The owner supplied the Nairobi dispatch location, four Kenya delivery zones, seven shipping methods/rates/estimates, free-shipping rules, and checkout location/details requirements.

Still awaiting owner confirmation: return window and return-shipping policy; any extra hygiene/seal conditions; review verification/moderation expectations; and search-history retention/deletion rules. Do not invent these facts, publish related policy metadata, or seed fake reviews.

## 1. Principles (the anti-hallucination contract)

1. **Borrow, don't rebuild.** Commerce logic comes from Medusa v2. UI primitives come from shadcn/ui, Embla, Vaul, nuqs. The admin is the stock Medusa Admin extended through the Admin SDK. Custom code is only for glue and lingerie-specific rules.
2. **No invented facts.** Package names, versions and APIs are verified before use. Response shapes come from `@medusajs/types` and `@medusajs/js-sdk`, validated with Zod at boundaries.
3. **No hardcoded commerce or marketing data.** Products, prices, stock, reviews, order status, tracking, banners and ad IDs come from Medusa, Meilisearch or PostgreSQL. Sandbox integrations are real adapters behind the production interface, never inline fake timeouts in components.
4. **Vertical slice first.** A working purchase path (browse, PDP, cart, checkout with test payment, order visible in admin) exists by the end of Phase 2.
5. **Gates are evidence, not claims.** A phase is done only when the agent pastes the actual command output for every exit-gate item. No output, not done.
6. **One phase per session and branch.** Never start Phase N+1 until Phase N's gate passes and the owner says GO.
7. **Admin travels with the feature.** Any module that holds business data ships its admin screens in the same phase. If staff cannot manage it from the admin, the feature is not done.
8. **Tests assert real values.** The strongest anti-mock gate is Playwright asserting that on-screen values equal Store API values from the seeded database. `scripts/check-no-mocks.sh` is a secondary guard only.

### Verification log (mandatory)

Before adding any dependency, the agent appends a row to `docs/verification-log.md`: package, exact version installed, npm publisher, last release date, Medusa v2 compatibility evidence, and the docs URL used. Unverifiable packages are rejected; the agent proposes an alternative or writes a thin adapter. This applies especially to payment, fulfilment, search and tracking plugins. Pin whatever actually installs; do not trust version claims from this plan.

## 2. Stack

| Need | Use |
| --- | --- |
| Commerce core, cart, orders, inventory, promotions | Medusa v2 (`@medusajs/medusa`, `@medusajs/js-sdk`), scaffolded with `create-medusa-app` |
| Admin | Medusa Admin, extended with the Admin SDK (custom routes and widgets). No separate admin app |
| Storefront | Next.js (App Router) + Tailwind v4 + shadcn/ui |
| Carousels / lookbook rail | `embla-carousel-react` + `motion` |
| Drawers / sheets | Vaul via shadcn Drawer (mobile) and Sheet (desktop) |
| URL-synced filters | `nuqs` |
| Search and facets | Meilisearch + Medusa Meilisearch plugin (verify the plugin first) |
| Bundles / looks | Medusa bundled-products recipe, extended with look metadata |
| Payments | Medusa Payment Module: Paystack provider (verify) and a custom M-Pesa Daraja provider written against the Payment Module interface |
| Fulfilment / tracking | Custom Shipment Tracking module + authenticated courier webhooks |
| Consent and tracking | Custom Consent module and a storefront consent manager; Meta Pixel + Conversions API, TikTok Pixel + Events API, GA4 + Google Ads tags with Google Consent Mode (verify each against current official docs) |
| Media | Medusa file provider on S3 or Cloudflare R2 |
| Tests | Vitest (backend integration), Playwright (E2E) |
| Ops | Docker Compose (Postgres 16, Redis, Meilisearch), Sentry, structured JSON logs |

## 3. Design contract

The reference screenshots in `docs/inspo/` should be cropped clean (no Instagram status bar, captions or overlay text) and named by content. The agent derives `docs/design-spec.md` from them and the owner reviews it before Phase 1 ends. Colours in the spec are estimates until the owner confirms them; the rose accent `#E11D48` is confirmed.

| Reference file | What to take from it |
| --- | --- |
| `search-history-and-track-order` | Search screen: history chips, recommended rows with thumbnails. Track order layout: header, status headline, ETA and order chip, four-step progress, courier card, full-width confirm button. Use the timeline, **not the map** |
| `product-tile-before-after` | Product tile target (the After): clean image area, heart, discount badge, circular quick-add plus, name, price with compare-at, rating |
| `catalog-grid-filters` | Search field, horizontal filter pills (Sort, Size, Color, Price), result count, 2-column grid, discount badge, wishlist heart, quick-add, frosted floating dock with cart badge |
| `pdp-size-grid-fix` | Size grid with struck-through unavailable sizes, delivery and returns strip, sticky Add to bag bar |
| `pdp-before-after` | Target is the After: compare-at with percent-off pill, labelled colour swatches, filled selected size, disabled size, sticky bar with price and Add to Bag |
| `order-status-notch-card` | Dark notched status card with progress arc and View Details. Reuse for order status on Home and Profile |
| `nav-ai-orb` | Floating dock: left pill with active expanded item, separate right pill |
| `lookbook-mobile` | Centered sharp model, blurred neighbours, numbered rail 01 to 06 with pause control, In this look list, Add full look to bag bar |
| `hero-benefit-second` | Hero copy pattern: lead with the product, benefit line second |

Not supplied: desktop references, a hotspot reference, a dark nav variant. Where a screen has no reference (desktop layouts, hotspots), the agent proposes a layout from the tokens and waits for owner approval. It never invents a reference.

These references show shoes, food, a flight card and electronics. Lingerie imagery, copy and tone come from the owner. The agent never invents product photos.

**Navigation (one canonical system):** mobile uses a frosted floating dock with a left pill (Home, Search, Saved, Profile, active item expanded) and a separate right pill (Bag with live count badge). Desktop uses a top header with the same destinations. Pick this once in design-spec.md and do not mix in other nav styles.

**Tokens:** colours, radii, elevation, typography scale, spacing and safe-area rules live as Tailwind v4 CSS variables in design-spec.md. Components use only tokens.

## 4. Lingerie and apparel domain requirements

These go into the Phase 1 data model and are never retrofitted.

- **Size matrices.** Apparel sizes (XS to XXL) and bras (Band x Cup), via Product Options plus variant metadata. Selecting a band disables cups that are out of stock. Cap launch sizes to control variant explosion (roughly 100 variants per colour per bra otherwise).
- **Sets with per-piece sizes.** A 2 or 3 piece set lets the customer pick a different size per piece. Inventory is validated per SKU; bundle price is applied.
- **Size guide.** PDP modal converting underbust and bust measurements (cm or in) to UK, US and EU sizes, with sister-size suggestions when an exact SKU is out of stock.
- **Hygiene.** Product flag `hygiene_sealed`. PDP and checkout show a notice; self-service returns are restricted for opened hygiene items.
- **Discreet packaging and billing descriptor.** Checkout option (default on) stored on cart and order metadata and shown on packing slip and confirmation email. Neutral payment descriptor configured with the payment provider.
- **Reviews with fit feedback.** Verified-purchase flag, rating 1 to 5, fit: runs small, true to size, runs large.
- **Privacy.** Wishlist, search history and order data are sensitive for this category. Minimal logging, no PII in client logs, clear data-deletion path. Ad and analytics events never carry lingerie product names where avoidable (see Phase 6).

## 5. Phases

Every phase lists **Admin deliverables**: the screens staff need for what that phase created. They are part of the exit gate.

### Phase 0: Foundations and guardrails

**Actions**

- Scaffold monorepo with `create-medusa-app` (Medusa backend, admin, Next.js storefront).
- `docker-compose.yml` for Postgres 16, Redis, Meilisearch. Env template naming every required variable.
- Review and clean `docs/inspo/`; write `docs/design-spec.md` with tokens.
- Add `AGENTS.md` from the repository's existing agent rules, `docs/verification-log.md`, ESLint, `tsc --noEmit`, Vitest, Playwright (390x844 and 1440x900 projects), `scripts/check-no-mocks.sh`.
- Rule recorded in AGENTS.md: no third-party tracking scripts exist anywhere before Phase 6.
- Agent proposes folder structure, skills to activate, and missing secrets, then waits for GO.

**Admin deliverables:** stock Medusa Admin boots and the owner can log in.

**Exit gate:** `docker compose up -d`; `medusa db:migrate`; backend health returns 200; storefront loads with zero console errors; admin login works; lint, typecheck and an empty Playwright run pass in CI.

### Phase 1: Backend core, catalog and seed

**Actions**

- Configure regions, currencies, tax region, shipping options and stock locations.
- Product model: apparel and bra options, `hygiene_sealed`, compare-at pricing.
- Adapt the bundled-products recipe into a Looks module (look number, hero image, subtitle, hotspot coordinates per piece).
- Custom modules: Reviews (with fit feedback), Wishlist, Search History.
- Install and configure the verified Meilisearch plugin; index products, categories, sizes, colours, prices.
- Deterministic, idempotent seed script: the exact 15 owner-approved products and seven categories, owner-approved stock, four shipping zones and seven shipping methods. Do not seed unapproved looks, promotions, or reviews; add them only when their business data is owner-supplied.

**Admin deliverables**

- Product screen shows and edits `hygiene_sealed`, compare-at price, and the bra Band x Cup variant grid.
- Bulk product and stock import and export (CSV).
- Looks screen: create and edit looks, link pieces, set bundle price (hotspot placement UI arrives in Phase 4).
- Reviews screen: list, approve, hide, reply.

**Exit gate:** Vitest integration suite passes for product listing, variant filtering, bundle creation, adding a mixed-size bundle to cart, and Meilisearch facet queries. Re-running the seed changes nothing. Every entity above is manageable in the admin (screenshots attached).

### Phase 2: Vertical slice (browse to paid order)

**Actions**

- Minimal Catalog page and PDP: gallery, labelled colour swatches, size grid with disabled sizes, size guide modal, hygiene notice, sticky Add to Bag.
- Cart (sheet or page) with server-persisted state and live badge.
- Checkout: address, shipping method, discreet packaging toggle, promo code, payment via Paystack in test mode through the Medusa Payment Module.
- Order confirmation page.

**Admin deliverables:** order appears in the admin with discreet-packaging flag, payment status and shipping method visible; staff can fulfil and cancel; inventory adjusts.

**Exit gate:** Playwright (mobile and desktop): open PDP, select size, add to bag, reload and confirm persistence, apply promo, check out with a test card, see confirmation, and see the order in admin. An out-of-stock variant is unselectable. On-screen price and stock equal Store API values.

### Phase 3: Search, facets and catalog grid

**Actions**

- Search screen: input, filter trigger, history chips persisted per user or session, live recommended rows with thumbnails and currency-formatted prices.
- Catalog grid: filter pills (Sort, Size, Color, Price, Category) synced to the URL with `nuqs`, result count, grid and list toggle, discount badges computed from compare-at pricing, wishlist heart, ratings from the Reviews module, quick-add with mini size sheet.

**Admin deliverables:** reindex-search button and index status; category management; top search terms and zero-result searches report (aggregated, no personal data).

**Exit gate:** `Size=34C`, `Color=Black`, `Sort=price ascending` updates the URL, returns exactly the Meilisearch result set, survives hard reload, and quick-add updates the bag count with zero layout shift. Wishlist persists across sessions.

### Phase 4: Catwalk lookbook and Shop the Look

**Actions**

- Catwalk hero (Embla + motion): sharp centered model, blurred neighbours, numbered rail 01 to 06, pause and play, swipe on mobile; desktop layout with look rail (layout proposed by agent, owner approves).
- Hotspot dots on the model; tap opens that piece.
- In this look drawer (Vaul on mobile, Sheet on desktop): numbered pieces, per-piece size pickers, real-time stock, live bundle price, Add full look to bag calling the bundle-to-cart endpoint.
- Finalise the floating dock with live cart count.

**Admin deliverables:** Looks manager upgrade: upload hero image, click on the image to place and move hotspot dots, reorder looks 01 to 06, publish or unpublish, live preview.

**Exit gate:** Playwright scrubs through looks, picks different sizes for piece 1 and piece 2, adds the full look, reloads, and confirms both SKUs in the real Medusa cart with the bundle price. Mixed-size inventory is validated per SKU. Moving a hotspot in the admin moves it on the storefront.

### Phase 5: Payments, shipping, accounts and order lifecycle

**Actions**

- Custom M-Pesa Daraja STK Push provider: initiate, callback verification, timeout and retry handling, idempotency. Sandbox via env vars, same interface in production.
- Keep Paystack for cards. Neutral billing descriptor configured.
- Customer accounts: sign up, sign in, order history, saved addresses, wishlist, data deletion.
- Shipment Tracking module: stages (accepted, packing, dispatched, out for delivery, delivered), courier metadata, ETA; updated by authenticated courier webhooks and an admin simulator for local testing.
- Order status UI: dark notched status card (Home and Profile) with progress arc; Track Order screen as a status timeline with courier details and an Order Received confirmation. No map.
- Transactional emails: confirmation, dispatched, delivered; discreet wording, no product names in subject lines.
- Returns flow honoring the hygiene rule.
- Tax: configure VAT in the tax region. If selling in Kenya, record a decision on KRA eTIMS invoicing with the owner's accountant.

**Admin deliverables**

- Shipment screen on each order: advance stages, edit courier and ETA, see webhook history.
- Returns queue showing the hygiene-rule decision, with approve, refuse and refund actions.
- Payment screen: M-Pesa and card status, failed and pending payments, manual reconcile.
- Customer lookup and data-deletion request queue.
- Email template review (preview each email with seed data).

**Exit gate:** End-to-end test pays by card (test) and by M-Pesa sandbox, fires webhook transitions through to delivered, asserts the notched card and the tracking screen update, receives the emails, and completes a return on an eligible item while an unsealed hygiene item is refused. Each step is visible in the admin.

### Phase 6: Admin extensions, marketing and consent

Earlier phases built the admin screens for their own modules. This phase adds permissions, promotions, paid-ad tracking, consent and the dashboard.

**6a. Roles and audit**

- Roles: Owner, Staff, Support. Verify what Medusa v2 provides out of the box and log it; add thin custom checks on admin routes where it falls short.
- Audit log of admin actions (who changed a price, stock, order status, look or banner, and when).

**6b. On-site promotions**

- Content Blocks module: announcement bar, homepage hero slots, promo banners, with start and end schedule, position, link target, and draft or published state.
- Admin screens: list, create, edit, reorder, schedule, preview. The storefront reads blocks from the Store API; no hardcoded banner copy.
- Sale scheduling: start and end dates on compare-at pricing and on promo codes.

**6c. Cookie consent**

- Consent banner with accept, reject and per-category choices (essential, analytics, advertising). Reject is as easy as accept. Preference is stored and can be changed later from a footer link.
- Consent records stored server-side (timestamp, categories, policy version) without extra personal data.
- Hard rule: with consent absent or declined, zero requests go to Meta, TikTok or Google tracking endpoints, and no marketing cookies are set.
- Google Consent Mode defaults to denied until the visitor chooses; verify the current requirements in Google's docs.
- Confirm with the owner's legal adviser what the launch country requires (for Kenya, the Data Protection Act). Record the decision in `docs/decisions.md`.

**6d. Paid advertising: Meta, TikTok, Google**

- Marketing Settings screen (Owner only): Meta Pixel ID and Conversions API token, TikTok Pixel ID and Events API token, GA4 measurement ID, Google Ads conversion ID and label. Secrets are stored server-side and never exposed to the browser. The agent asks for every ID and never invents one.
- One internal event layer on the storefront (`ViewContent`, `AddToCart`, `InitiateCheckout`, `Purchase`) that maps to each platform's event names. Verify each platform's current event names and parameters in their official docs and log them.
- Browser events fire only with advertising consent.
- Server-side `Purchase` to Meta Conversions API and TikTok Events API, deduplicated against the browser event by a shared event ID. Hashed identifiers only, and only where consent allows.
- Privacy rules for this category: event payloads use product IDs and categories rather than lingerie product names where the platform allows; no raw PII from the client; no events from account, wishlist or order-history pages.
- UTM and click-ID capture (UTM parameters, `fbclid`, `ttclid`, `gclid`) on first visit, stored on cart and order metadata when consent allows, and shown on the order screen.
- Admin report: orders and revenue by source and campaign. Ad spend is entered manually or imported by CSV; no ad-platform APIs in v1.

**6e. Dashboard**

- Sales by day, top products, low stock, abandoned carts, return rate, orders by status, orders by source.

**Exit gate**

- A Staff user cannot reach Owner-only screens; the audit log records each change.
- Playwright: schedule a banner in the admin; it appears on the storefront inside its window and disappears outside it.
- Playwright: with consent declined, zero tracking requests and no marketing cookies; with consent accepted, the four events fire to all three platforms with correct values. Changing the choice later takes effect immediately.
- Integration test: a `Purchase` event carries the same event ID in browser and server calls to Meta and TikTok, with no duplicate.
- An order placed through a `?utm_source=...` link shows that source in the admin report.
- Dashboard figures equal values computed directly from the seeded database.

### Phase 7: Hardening and launch readiness

**Actions**

- Security: webhook HMAC verification, idempotency on payment and cart completion, rate limiting on auth and search endpoints, CSP and security headers (CSP must allow only the consented tracking hosts), secrets audit, dependency audit, no PII in logs, admin 2FA or equivalent for Owner and Staff.
- Performance: Next.js Image with responsive sizes and blur placeholders, WebP or AVIF through the file provider, LCP under 2.5 s on throttled mobile. Tracking scripts load only after consent and must not break the LCP target.
- Accessibility and SEO: keyboard and screen-reader pass on drawers, consent banner and size grid; product structured data, sitemap, meta tags.
- Analytics and error tracking (Sentry), structured JSON logs, automated Postgres backups, production Dockerfiles, deploy pipeline and rollback notes.
- Legal pages: privacy and cookie policy (listing every tracker by name), returns (hygiene rule), terms, shipping.
- Full-journey Playwright suite: consent, lookbook, add mixed-size set, search and filter, single item, promo, discreet checkout, payment webhook, tracking, order received, review, plus an admin journey (create banner, update look, advance shipment, refuse hygiene return).

**Admin deliverables:** admin user guide for the owner and staff (orders, returns, looks, banners, marketing IDs, roles), and a seeded demo admin account for the final walkthrough.

**Exit gate:** 100% green Playwright suite on both viewports; `scripts/check-no-mocks.sh` reports 0 hits; Lighthouse mobile Performance and Accessibility at least 90; backup restore tested once; launch checklist signed by owner.

### Phase 8 (post-launch, optional)

- **AI Fit and Styling assistant** (Vercel AI SDK) with strictly scoped tools: `searchCatalog`, `getSizeRecommendation`, `checkVariantStock`. It may only link to real in-stock SKUs. Rate limited; no storing of body-measurement data without consent. Admin: conversation review with personal data removed, and a kill switch.
- **Live map tracking** only if the owner operates riders who report GPS. Otherwise keep the timeline.
- **Ad-platform API reporting** (pull spend and conversions automatically) once manual CSV becomes a burden.

## 6. Coverage matrix (nothing missed)

Every row needs a Playwright or Vitest test named in the repo before its phase closes.

| Capability | Phase | Verified by |
| --- | --- | --- |
| Catalog, variants, size matrices | 1, 2 | Vitest, Playwright |
| Seed idempotency | 1 | Vitest |
| Admin: product, variant grid, hygiene flag, bulk import | 1 | Playwright |
| Admin: reviews moderation | 1 | Playwright |
| Cart persistence | 2 | Playwright |
| Card checkout (test) | 2 | Playwright |
| Admin: order visible and fulfillable | 2 | Playwright |
| Search, filters, URL state | 3 | Playwright |
| Wishlist and history | 3, 5 | Playwright |
| Reviews and fit feedback | 1, 3, 7 | Vitest, Playwright |
| Lookbook, hotspots, set drawer | 4 | Playwright |
| Admin: hotspot editor reflected on storefront | 4 | Playwright |
| M-Pesa and webhooks | 5 | Integration test |
| Accounts and data deletion | 5 | Playwright |
| Tracking and order status UI | 5 | Playwright |
| Admin: shipment stages, returns queue, deletion queue | 5 | Playwright |
| Emails | 5 | Integration test |
| Returns and hygiene rule | 5 | Playwright |
| Tax and invoicing | 5 | Vitest |
| Admin roles and audit log | 6 | Integration test |
| Banners and announcement scheduling | 6 | Playwright |
| Cookie consent: no tracking before or after decline | 6 | Playwright |
| Meta, TikTok, Google events with correct values | 6 | Playwright |
| Server-side purchase dedupe (Meta, TikTok) | 6 | Integration test |
| UTM and click-ID capture and campaign report | 6 | Playwright |
| Admin dashboard accuracy | 6 | Vitest |
| Security headers, rate limits, CSP vs trackers | 7 | Automated checks |
| Performance and accessibility | 7 | Lighthouse in CI |
| Backups and rollback | 7 | Manual drill, documented |




. Collect for Phase 6: Meta Pixel ID and Conversions API token, TikTok Pixel ID and Events API token, GA4 ID, Google Ads conversion ID and label, and the legal adviser's answer on consent requirements.
