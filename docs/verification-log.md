# Verification log

| Package                                                       | Exact version | npm publisher / maintainers                                                                                                                         | Last release | Medusa v2 compatibility evidence                                                                                                                                                                                                                                       | Documentation                                                     |
| ------------------------------------------------------------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `create-medusa-app`                                           | `2.23.1`      | The npm metadata exposes maintainers, not a distinct publisher identity; maintainers and repository are MedusaJS-associated.                        | 2026-11-26   | Official Medusa CLI documentation describes the v2 project generator, `--version`, and the `apps/backend` plus optional `apps/storefront` monorepo layout.                                                                                                             | https://docs.medusajs.com/resources/create-medusa-app             |
| `@medusajs/medusa`                                            | `2.23.1`      | npm metadata lists the package maintainers and `medusajs/medusa` repository; a distinct publisher identity was not exposed by the queried metadata. | 2026-11-26   | The official Medusa CLI documents that `--version` pins every `@medusajs/*` package to the selected Medusa version.                                                                                                                                                    | https://docs.medusajs.com/resources/create-medusa-app             |
| `@swc/core` (transitive)                                      | `1.16.1`      | npm maintainer `kdy1`; repository `swc-project/swc`.                                                                                                | 2026-08-19   | Present in the generated Medusa v2.23.1 workspace lockfile; its postinstall validates the optional native binding and can use the WASM fallback. This is a build-tool dependency, not a Medusa integration.                                                            | https://github.com/swc-project/swc                                |
| `esbuild` (transitive)                                        | `0.28.2`      | npm maintainer `esbuild`; repository `evanw/esbuild`.                                                                                               | 2026-08-08   | Present in the generated Medusa v2.23.1 workspace lockfile; its postinstall selects and version-checks the platform binary. This is a build-tool dependency, not a Medusa integration.                                                                                 | https://github.com/evanw/esbuild                                  |
| `unrs-resolver` (transitive)                                  | `1.12.2`      | npm maintainer `jounqin`; repository `unrs/unrs-resolver`.                                                                                          | 2026-05-19   | Present in the generated Medusa v2.23.1 workspace lockfile; its postinstall delegates native-binding validation to `napi-postinstall`. This is a tooling dependency, not a Medusa integration.                                                                         | https://github.com/unrs/unrs-resolver                             |
| `msgpackr-extract` (transitive, optional native acceleration) | `3.0.7`       | npm maintainer Kris Zyp; repository `kriszyp/msgpackr-extract`.                                                                                     | 2026-11-05   | Present in the generated workspace lockfile and declares platform-specific optional packages. Native acceleration is not required for Phase 0, so its install script is not approved.                                                                                  | https://github.com/kriszyp/msgpackr-extract                       |
| `protobufjs` (transitive)                                     | `7.6.5`       | npm maintainers `dcode`, `fenster`, and `google-wombot`; repository `protobufjs/protobuf.js`.                                                       | 2026-07-04   | Present in the generated Medusa v2.23.1 workspace lockfile; the inspected postinstall only checks its version-scheme metadata. No lifecycle approval is needed for Phase 0.                                                                                            | https://github.com/protobufjs/protobuf.js                         |
| `tailwindcss`                                                 | `4.3.5`       | npm maintainers `malfaitrobin`, `adamwathan`, and `reinink`; repository `tailwindlabs/tailwindcss`.                                                 | 2026-11-06   | Official Tailwind docs document v4 with Next.js; the installed Medusa UI preset supports v4 since `2.22.3`.                                                                                                                                                            | https://tailwindcss.com/docs/guides/nextjs                        |
| `@tailwindcss/postcss`                                        | `4.3.5`       | npm maintainers `malfaitrobin`, `adamwathan`, and `reinink`; repository `tailwindlabs/tailwindcss`.                                                 | 2026-11-06   | Official Tailwind docs specify this as the PostCSS adapter for Tailwind v4 with Next.js.                                                                                                                                                                               | https://tailwindcss.com/docs/guides/nextjs                        |
| `@medusajs/ui-preset`                                         | `2.23.1`      | npm maintainers are MedusaJS-associated; repository `medusajs/medusa`.                                                                              | 2026-11-26   | Official Medusa UI installation docs say v2.22.3+ supports Tailwind v4 and prescribe importing `@medusajs/ui-preset/theme.css`.                                                                                                                                        | https://docs.medusajs.com/ui/installation/standalone-project      |
| `vitest`                                                      | `5.1.2`       | npm maintainers `ariperkkio`, `antfu`, `hiogawa`, `oreanno`, and `yyx990803`; repository `vitest-dev/vitest`.                                       | 2026-11-25   | Official Vitest docs require Node `>=22.12` and Vite `>=6.4`; the current environment is Node 24 and the backend scaffold includes Vite 8.3.8.                                                                                                                         | https://vitest.dev/guide/                                         |
| `@playwright/test`                                            | `1.65.1`      | npm maintainers include Microsoft Playwright maintainers; repository `microsoft/playwright`.                                                        | 2026-11-13   | Official Playwright docs describe projects and project-specific viewport/device configuration.                                                                                                                                                                         | https://playwright.dev/docs/test-configuration                    |
| `@rokmohar/medusa-plugin-meilisearch`                         | `2.5.0`       | npm maintainer `rokmohar`; repository `rokmohar/medusa-plugin-meilisearch`.                                                                         | 2026-11-24   | The v2.5.0 compatibility table explicitly supports Medusa `2.23.x`, Meilisearch `>=1.20`, and Node `>=22.12`; the workspace uses Medusa 2.23.1, Meilisearch 1.57, and Node 24. The plugin implements Medusa's Search Module provider and its route/admin integrations. | https://github.com/rokmohar/medusa-plugin-meilisearch/tree/v2.5.0 |

The plugin is configured as Medusa's Search Module provider, retaining the existing `product` index definition and its storefront route allow-list. The official provider configuration and index-definition guidance is at https://docs.medusajs.com/resources/infrastructure-modules/search; the plugin's v2.5.0 setup, route, and provider options are at https://github.com/rokmohar/medusa-plugin-meilisearch/tree/v2.5.0.

## Phase 0 runtime checks

Verified locally on 2026-11-27:

- `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`, and `pnpm check:no-mocks` pass. The Vitest and Playwright suites are intentionally empty until their planned feature tests are added.
- `docker compose --env-file .env.example config` passes. PostgreSQL reports ready, Redis returns `PONG`, and Meilisearch `/health` returns `{"status":"available"}`.
- `pnpm --filter @dtc/backend exec medusa db:migrate` completes with the configured Redis URL. Backend `/health` returns HTTP 200 `OK`.
- Admin email/password authentication succeeds, and a local publishable API key linked to the default sales channel allows the storefront to load.
- `pnpm --filter @dtc/storefront build` passes. Browser reloads return HTTP 200 with no console errors at 390×844 and 1440×900.
- At the end of Phase 0, the starter database still had a Denmark/EUR region and published demo products. The Phase 1 correction below changed the unchanged starter region/store to Kenya/KES and drafted only the exact, unmodified Medusa sample products.
- The environment already has listeners on ports 8000 and 9000. Local smoke tests used ports 18000 and 19000; generated credentials and local API keys are stored only in ignored `.env` files.
- The GitHub Actions workflow was added but has not been run on GitHub.

## Phase 1 foundations runtime checks

Verified locally on 2026-11-27:

- `@rokmohar/medusa-plugin-meilisearch@2.5.0` was installed after verifying its Medusa `2.23.x`, Meilisearch `>=1.20`, and Node `>=22.12` compatibility against the local stack and release documentation.
- `pnpm --filter @dtc/backend build` and `pnpm --filter @dtc/storefront build` pass. The storefront build requires the backend because its sitemap fetches Store API data; an initial attempt with the backend stopped failed with `ECONNREFUSED`, then passed with the backend available.
- `pnpm typecheck`, focused ESLint, `pnpm check:no-mocks`, and `git diff --check` pass. The full lint command exits successfully but reports existing warnings in unrelated storefront components.
- `pnpm --filter @dtc/backend exec medusa db:migrate` completed and migrated `product` from the PostgreSQL provider to Meilisearch. The exact unchanged Europe scaffold region/default store were updated to Kenya/KES, and the four unchanged Medusa starter products were drafted; modified records are left untouched.
- `pnpm --filter @dtc/backend exec medusa exec ./src/scripts/reindex-product-search.ts` reindexed the product search index. Store API checks returned the Kenya/KES region, `GET /store/products` returned 0 published products, and `POST /store/search` returned HTTP 200 with 0 hits.
- `/ke`, `/ke/shipping`, and `/ke/returns` returned HTTP 200. Shipping and return details remain unpublished unless region metadata contains complete values and `store_policies_confirmed: true`.
- At this Phase 1 checkpoint, existing European fulfillment, stock-location, tax, and shipping records were preserved rather than deleted; Kenya shipping and inventory were still unset pending owner data. The later owner catalog and Kenya shipping seed is documented below.
- This is not the Phase 1 exit gate: the Looks/Bundle, Reviews, Wishlist and Search History modules/admin screens, full catalog workflows, and integration/E2E gates remain incomplete or blocked on owner-supplied data.

The Store Search route contract and request shape were verified against https://docs.medusajs.com/api/store/search/search-indexes. The seed and migration workflow contracts were checked against the installed Medusa v2.23.1 workflow declarations. The repo has no Medusa/backend-specific skill; the Postgres skill was consulted for database work, and Medusa official documentation was used for the integration.

## Phase 1 owner catalog and Kenya shipping seed

Verified locally:

- The idempotent catalog seed reconciles the owner-approved 15 products, seven categories, inventory, and File Module assets without creating additional products. The Store API previously returned all 15 published products.
- The owner-approved Kenya shipping configuration is persisted: Nairobi Central Dispatch Hub, four delivery zones, seven calculated shipping options, and the enabled `luxe-manual_manual` provider. The provider is linked to the Nairobi location before options are created.
- The original area endpoint returned 85 choices (12 Nairobi Central, 14 Greater Nairobi, 12 Upcountry Major, and 47 county-level “Other town” entries). The owner then requested Embakasi, Kayole, Eastleigh, Langata, Githurai, and Lodwar; the live endpoint now returns 91 choices (12, 20, 12, 47). The Nairobi City “Other town” fallback is assigned to Greater Nairobi. The five added Nairobi mappings are temporary pending owner confirmation. No `(provinceCode, city)` appears in multiple zones.
- The seed reconciles those six additions and the Nairobi fallback move without replacing service-zone IDs. A subsequent seed run created 0 products, categories, inventory levels, or shipping options.
- Real Store API checks passed for the exact KES 3,000 and KES 5,200 carts and Kilimani, Thika, Kisumu, and Lodwar addresses. All option-list and price-calculation requests returned HTTP 200; rates matched the owner’s expected values, and Kilimani returned no Fargo options.
- Medusa’s shipping-price context omits calculated line-item totals, so a `calculateShippingOptionsPricesWorkflow` hook now reads the cart’s `item_total` and passes it to the provider for the threshold calculation.
- `pnpm --filter @dtc/backend exec tsc --noEmit` passes; `pnpm --filter @dtc/backend exec vitest run tests/luxe-shipping.test.ts` passes (8 tests).
- The owner-corrected Phase 1 gate is implemented: Looks/Bundles, Reviews, Wishlist, and Search History modules have Store APIs and Admin CRUD APIs; apparel and Band × Cup options, `hygiene_sealed`, compare-at pricing, and the KES product index are present. No custom Admin UI screens were added.
- Verification on 2026-11-28: backend and storefront typechecks pass; backend Vitest reports 6 files and 25 tests passed; storefront variant-availability tests report 2 passed; all 3 Medusa HTTP integration suites report 13 tests passed; and the live Meilisearch facet integration reports 2 tests passed. `pnpm lint`, `pnpm check:no-mocks`, and `git diff --check` pass. The HTTP integration script sets `--testTimeout=180000` because Medusa startup exceeded Jest's 60-second default during the first full run; the standard script was then verified on the Admin CRUD suite (4 tests passed).
- The bundle HTTP integration uses a temporary Medusa database and real stock levels: adding a bra and a differently sized brief totals KES 2,500; choosing an out-of-stock brief variant fails and leaves the cart unchanged. The variant-availability tests verify that out-of-stock cups are disabled for the selected band/color in the storefront.
- The Meilisearch integration test uses a disposable index and live facet/filter requests with the production field names (`category`, `option_values`, `on_sale_kes`, and `min_price_kes`); it does not write to the production `product` index. Jest HTTP integration runs use the PostgreSQL search provider because Jest cannot load the plugin's ESM-only Meilisearch client; normal development continues to use Meilisearch.
- The approved seed contains exactly three Looks: Look 01 (Cloud Wireless T-Shirt Bra + Seamless Bikini Panties, KES 2,550 / compare-at KES 2,850), Look 02 (Scalloped Lace Bralette + Sexy Lace Bikini Panties, KES 2,400 / compare-at KES 2,700), and Look 03 (Christmas Tartan Pajamas + Ribbed Modal Boy Shorts, KES 4,600 / compare-at KES 5,000). Descriptions and hero images remain unset.
- The approved promotions are WELCOME10 (10% off the first order after email verification, KES 2,000 tax-inclusive item subtotal minimum, excluding shipping), automatic PANTY3PACK (15% off eligible panties at 3+ units; bundle lines neither count nor receive it), and FESTIVE15 (15% off Christmas pajamas, inactive until dates are supplied and not applicable to Look 03). Only one code applies; when a code and automatic offer both qualify, only the larger discount is used.
- The seed run created exactly the three approved Looks and three approved promotions; a second run created zero Looks or promotions. No fake reviews are seeded in production, and no extra Looks or promotions were added.
- The shipping-status simulator and courier milestones are deferred to Phase 5; custom Admin UI screens are deferred to Phase 6. The built-in Admin entity list and unverified inventory CSV-import capability are recorded in [PLAN-CHANGES.md](./PLAN-CHANGES.md). The owner has recorded GO for Phase 2; its preflight is complete and implementation is in progress.

## Phase 2 payment and UI dependency preflight

The owner authorized Phase 2 and supplied test-mode Paystack keys in the root `.env`. Key values were not printed or copied into tracked files.

| Candidate                | Verified metadata                                                                                                                       | Compatibility decision                                                                                                                                                                                                                                                                    | Documentation                                                                                                                                                                                                                                    |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `medusa-paystack-plugin` | Latest `0.1.1`, npm publisher/maintainer `fmacmak`, published 2026-03-13.                                                               | Rejected: registry peer dependencies pin `@medusajs/*` to `2.13.3`, while this workspace uses `2.23.1`; the marketplace's broad “v2” label is not sufficient compatibility evidence. No package installed. Implement the thin provider against Medusa's Payment Module interface instead. | https://registry.npmjs.org/medusa-paystack-plugin ; https://medusajs.com/integrations/paystack ; https://docs.medusajs.com/resources/references/payment/provider ; https://docs.medusajs.com/resources/commerce-modules/payment/payment-provider |
| `embla-carousel-react`   | Latest stable `8.6.0`, npm publisher/maintainer `davidjerleke`, published 2025-04-04; peer range includes React 19.                     | Compatible with the storefront's React `19.0.5`; use for the PDP swipe gallery.                                                                                                                                                                                                           | https://registry.npmjs.org/embla-carousel-react ; https://www.embla-carousel.com/docs/get-started/react                                                                                                                                          |
| `vaul`                   | Latest `1.1.2`, npm publisher/maintainer `emilkowalski`, published 2024-12-14; peer range includes React and React DOM 19.              | Compatible with the storefront; use for the mobile cart sheet.                                                                                                                                                                                                                            | https://registry.npmjs.org/vaul ; https://vaul.emilkowal.ski/                                                                                                                                                                                    |
| `lucide-react`           | `1.82.0`, npm publisher `GitHub Actions`, maintainer `ericfennis`, published 2026-11-27; peer range includes React 19.                  | Compatible with the storefront; pinned to a release older than the supply-chain release-age window; use tree-shaken icons per the design spec.                                                                                                                                            | https://registry.npmjs.org/lucide-react ; https://lucide.dev/guide/react                                                                                                                                                                         |
| `shadcn` CLI             | Latest `4.23.1`, npm publisher `GitHub Actions`, published 2026-11-25. shadcn/ui is a source component registry, not a runtime package. | The storefront already has Radix Accordion, Headless UI, and the Medusa UI theme preset. Do not install a separate runtime; use the existing accessible primitives and add no component outside the design spec's allow-list.                                                             | https://registry.npmjs.org/shadcn ; https://ui.shadcn.com/docs/installation/next                                                                                                                                                                 |
| `nuqs`                   | Not installed.                                                                                                                          | Not added: URL-synced search/filter state is explicitly out of Phase 2 scope.                                                                                                                                                                                                             | https://nuqs.dev/                                                                                                                                                                                                                                |

Paystack's official API reference confirms that amounts are sent in currency subunits (multiply KES by 100), KES is supported in Kenya, and transactions are initialized server-side and verified by reference. The official test-card documentation confirms the test PAN `4084 0840 8408 4081`, CVV `408`, and any future expiry. The custom provider will use server-side verification and will not expose the secret key to the storefront.

- https://paystack.com/docs/api/
- https://paystack.com/docs/api/transaction/
- https://paystack.com/docs/v2/
- https://paystack.com/docs/v2/gh/payments/channels/cards
- https://paystack.com/docs/payments/verify-payments/
- https://docs.medusajs.com/resources/commerce-modules/payment
- https://docs.medusajs.com/resources/commerce-modules/payment/payment-flow
- https://docs.medusajs.com/resources/infrastructure-modules/payment
- https://docs.medusajs.com/resources/storefront-development/checkout/cart

Installed after the checks above: `embla-carousel-react@8.6.0`, `vaul@1.1.2`, and `lucide-react@1.82.0`. The lockfile resolves without a release-age exception. No Paystack integration package, `shadcn` runtime dependency, `motion`, or `nuqs` was installed.

## Phase 2 checkout runtime

Verified locally on 2026-11-28:

- `pnpm typecheck` passes for backend and storefront.
- `pnpm --filter @dtc/backend exec vitest run tests/luxe-paystack.test.ts tests/luxe-shipping.test.ts` passes: 2 files, 20 tests.
- `pnpm exec prettier --check apps/backend/src/modules/luxe-paystack/service.ts apps/backend/tests/luxe-paystack.test.ts apps/storefront/src/app/api/paystack-return/route.ts` reports all files formatted.
- `pnpm check:no-mocks` reports no obvious hardcoded commerce fixtures or literal commerce values.
- `pnpm test:e2e` exits successfully with `--pass-with-no-tests`; `tests/e2e` contains no Playwright specs, so the Phase 2 Playwright gate is not passed.
- Backend `/health` and storefront `/ke` returned HTTP 200.
- A real Store API cart with the automatic `PANTY3PACK` promotion returned `item_subtotal=4150`, `item_total=3857.5`, `discount_total=292.5`, `shipping_total=300`, `tax_total=0`, and `total=4157.5` KES. The checkout UI showed the same item subtotal, discount, shipping, tax, and total.
- The Paystack adapter now converts positive KES amounts with up to two decimal places to subunits; the focused tests cover integer/fractional conversion and invalid precision/amounts. The callback requests `*region.countries` and `*payment_collection.payment_sessions` and accepts `pending`, `authorized`, or `captured` sessions. This was needed because the successful test transaction had an `authorized` session.
- A Paystack test-card transaction completed for the cart. Admin API verification showed `payment_status=captured`, payment collection `completed`, captured amount KES 4,157.50, discreet packaging enabled, and Nairobi Doorstep Rider (Standard) at KES 300. The order remains pending fulfillment.
- The order reserved one bra and three panties: available inventory changed from 25 to 24 for the bra and from 25 to 22 for the panties; Medusa's `stocked_quantity` remains 25 until fulfillment.
- The initial Paystack return reached `payment_failed` before the callback-session guard was corrected. After the fix, a fresh single-pass browser checkout on desktop completed through the hosted Paystack test-success flow and reached the order-confirmation page. The cart was persisted into checkout, selected Nairobi Doorstep Rider (Standard) at KES 300, and showed the default-on discreet packaging option. Admin API verification for `order_01M8GYENN3SC6H1ZY95FMMSPEN` showed `payment_status=captured`, payment collection `completed`, total KES 2,150, discreet packaging enabled, and the expected shipping method. The order remains pending fulfillment.
- The active-cart desktop checkout run had no observed JavaScript console errors; it did show Next.js image-quality/font-preload warnings. The hosted Paystack page emitted third-party Google Analytics requests. Mobile PDP and cart had no observed console errors, but the mobile and desktop Playwright project suite and automated console assertions remain outstanding.
- Order details were verified through the authenticated Medusa Admin API. Admin UI fulfillment/cancellation actions, the desktop/mobile Playwright project suite, screenshot comparisons, and the required cart/checkout layout approval remain outstanding.

## Phase 2 Paystack webhook hardening and browser verification

Verified locally on 2026-11-28:

- The webhook URL is `POST /hooks/payment/luxe-paystack_paystack`. In the Paystack Dashboard, configure the test-mode webhook URL as `https://<public-backend-host>/hooks/payment/luxe-paystack_paystack`. For local testing, expose the backend's configured port (currently `19000`) through an HTTPS tunnel, then use the tunnel's public URL with the same path; Paystack cannot deliver to `localhost`.
- Keep `PAYSTACK_SECRET_KEY` in the backend environment. The route preserves the raw request body and validates `x-paystack-signature` as HMAC-SHA512 using that key before Medusa queues the event. No separate webhook-secret environment variable is used. This follows the requested secret-key signature flow; Paystack's current documentation also describes a newer signing-secret header, so retain the secret key and verify the `x-paystack-signature` header used by this integration.
- Official setup and signature references: https://paystack.com/docs/payments/webhooks/ and https://dashboard.paystack.com/v2/developers/api-configuration. The dashboard requires a publicly reachable URL and successful webhook acknowledgments.
- The HTTP integration test passed: `1` suite and `1` test. It exercises invalid signatures (401), amount/currency mismatches (400), failed-payment/no-order behavior, transaction-verification mismatch, stale cart totals, successful payment capture/order creation, duplicate delivery (exactly one order), and Admin API visibility. Paystack HTTP is stubbed only at the backend network boundary.
- `pnpm --filter backend exec vitest run tests/luxe-paystack.test.ts` passed: `1` file, `19` tests. The added case confirms Paystack's API error message is surfaced alongside its HTTP status.
- `pnpm --filter backend exec tsc --noEmit` passed.
- `pnpm test:e2e` passed on both configured projects: `4` tests passed (`mobile` 390x844 and `desktop` 1440x900). The suite confirmed the out-of-stock `BRA-CLD-BLK-32B` is unselectable, cart persistence and Store API price totals, promotion application, and Paystack initialization with a reference, KES currency, matching subunit amount, and hosted-checkout redirect. The hosted page was not bypassed or completed by automation.
- The checkout test allows up to 30 seconds for server-backed add-to-cart and shipping transitions; a 5-second assertion intermittently expired while the server action was still pending under parallel browser runs. The full suite passed after increasing those action waits.
- The webhook route and transaction initialization are verified, but a manual test-card payment, Admin UI fulfillment/cancellation, required screenshot comparison and cart/checkout layout approval remain outstanding. Phase 2 is not signed off.

## Phase 1 gate re-verification and database scope

Verified locally on 2026-11-28:

- `pnpm test` passed: backend Vitest `7` files / `46` tests and storefront Node tests `2` / `2`. Node emitted a non-fatal module-type warning for `apps/storefront/src/lib/util/inventory.ts`.
- HTTP integration command ran `custom-module-admin.spec.ts` and `look-bundle-cart.spec.ts`: `2` suites passed, `5` tests passed. These cover Looks CRUD, Reviews moderation CRUD, Wishlist CRUD, Search History CRUD, and mixed-size bundle-to-cart with per-SKU stock validation.
- `pnpm --filter @dtc/backend test:integration:meilisearch` passed: `2` facet tests.
- `pnpm --filter @dtc/backend exec tsc --noEmit`, `pnpm typecheck`, `pnpm lint`, `pnpm check:no-mocks`, and `git diff --check` passed.
- The integration HTTP runner creates isolated temporary databases named `...-integration-1`; it does not use the development database. Unit tests use in-memory/test doubles and do not read the Medusa database. The live Meilisearch facet tests use a disposable index. Playwright runs the local storefront against the local Medusa backend (`PORT=19000`), which uses `DATABASE_URL` from `apps/backend/.env`.
- Authenticated local Admin API lookup for `order_01M8GYENN3SC6H1ZY95FMMSPEN` returned HTTP 200 with `status=pending`, `payment_status=captured`, and `discreet_packaging=true`. Therefore that order exists in the current local development database. Integration-test records would be absent from the Admin UI if it were connected to one of the isolated integration databases; the exact prior Admin UI URL/filter was not captured, so that is a likely explanation rather than a proven cause of the earlier empty list.
- On the successful mobile and desktop checkout run, Playwright's storefront-origin assertions reported no JavaScript console errors, page errors, local HTTP failures (including 404s), or image/font warnings. The two previously mentioned desktop 404 URLs were not present in the available logs or test artifacts, so they cannot be named or conclusively attributed from this workspace evidence.

## Phase 2 current verification and review artifacts

Verified locally on 2026-11-28:

- The complete Playwright suite passed without `--grep`:
  ```
  $ pnpm test:e2e
  $ playwright test
  Running 4 tests using 2 workers
    ✓ 2 [mobile] an out-of-stock bra variant cannot be selected (10.2s)
    ✓ 3 [desktop] an out-of-stock bra variant cannot be selected (5.9s)
    ✓ 1 [mobile] a Store API-priced cart persists and reaches hosted Paystack checkout (1.2m)
    ✓ 4 [desktop] a Store API-priced cart persists and reaches hosted Paystack checkout (56.2s)
  4 passed (1.3m)
  ```
  The checkout assertions compare prices, cart totals, stock, discount, amount subunits, currency, and payment reference to the live Store API. The browser checks report no storefront console errors, page errors, local HTTP failures, or image/font warnings.
- The default E2E storefront origin is now `http://localhost:8000`; Next.js 16's development-origin restriction had blocked `127.0.0.1`. The checkout flow still stops at the hosted Paystack redirect; no attempt was made to bypass its bot challenge.
- Cart thumbnails use `loading="eager"` for full-page and sheet cart rows because those images are visible in the cart viewport; preview thumbnails remain lazy. This fixes the observed LCP warning by setting loading priority, not by suppressing diagnostics. Next.js documents the `loading` behavior at https://nextjs.org/docs/app/api-reference/components/image.
- The earlier desktop 404s were traced to Next link prefetches from cart product links; those links already use `prefetch={false}`. Their exact historical request URLs were not captured in available logs, so they cannot be named reliably. The current checkout run asserts zero local HTTP failures. Playwright's project configuration is documented at https://playwright.dev/docs/test-configuration.
- All backend HTTP integration suites passed after assigning the runner port `19100` to avoid the pre-existing listener on `19000`:
  ```
  PASS integration-tests/http/luxe-promotions.spec.ts (86.128 s)
  PASS integration-tests/http/custom-module-admin.spec.ts (67.279 s)
  PASS integration-tests/http/look-bundle-cart.spec.ts (73.758 s)
  PASS integration-tests/http/paystack-webhook.spec.ts (110.498 s)
  Test Suites: 4 passed, 4 total
  Tests:       14 passed, 14 total
  Snapshots:   0 total
  Time:        343.222 s
  Ran all test suites.
  ```
  The tests cover the Looks/Bundles, Reviews, Wishlist and Search History Admin CRUD APIs, mixed-size bundle stock validation, promotions, and Paystack webhook validation/idempotency. The first run using the occupied port `19000` failed during Medusa startup with `EADDRINUSE`; rerunning on `19100` passed.
- Verbose Phase 1 CRUD and mixed-size bundle evidence:
  ```
  PASS integration-tests/http/look-bundle-cart.spec.ts (42.554 s)
    ✓ adds mixed-size pieces at the bundle price and rejects an out-of-stock SKU (2222 ms)
  PASS integration-tests/http/custom-module-admin.spec.ts (61.949 s)
    ✓ creates, reads, updates, and deletes a look and its pieces (1004 ms)
    ✓ creates, reads, moderates, and deletes a review (1283 ms)
    ✓ creates, reads, updates, and deletes a wishlist item (823 ms)
    ✓ creates, reads, updates, and deletes a search entry (847 ms)
  Test Suites: 2 passed, 2 total
  Tests:       5 passed, 5 total
  Time:        104.653 s
  ```
- `pnpm --filter @dtc/backend test:integration:meilisearch` passed: `2` facet tests on a disposable index:
  ```
  ▶ live Meilisearch product facets
    ✔ returns grouped option facets filtered by category and selected band (22.052108ms)
    ✔ combines sale and numeric price filters to isolate a product (10.562108ms)
  ✔ live Meilisearch product facets (1332.741843ms)
  ℹ tests 2
  ℹ suites 1
  ℹ pass 2
  ℹ fail 0
  ℹ duration_ms 1690.23235
  ```
- `pnpm exec turbo run test --force` passed without cached results: backend Vitest `8` files / `47` tests and storefront Node tests `2` / `2`. Node emitted a non-fatal `MODULE_TYPELESS_PACKAGE_JSON` warning for `src/lib/util/inventory.ts`; Node reparses it as an ES module, affecting startup performance only. No image or font warning was emitted.
- `pnpm typecheck` passed for backend and storefront. `pnpm lint` exited `0` with `0` errors and `26` warnings in each package; the warnings are existing Medusa route-mutation and React hook/ref diagnostics. `pnpm check:no-mocks` reported no hardcoded commerce fixtures or literal commerce values.
- The idempotent catalog seed reported `0` new products, categories, inventory levels, Looks, promotions, and shipping options. It reindexed the same `15` products and activated Meilisearch index version `17`; catalog records were unchanged, but the search index alias/version was refreshed.
  ```
  info:    Making "product" version 17 active
  info:    Reindexed "product": 15 documents in 2s
  info:    Seeded 0 of 15 approved products; 0 categories and 0 inventory levels created.
  info:    Seeded 0 of 3 owner-approved looks.
  info:    Seeded 0 of 3 owner-approved promotions; FESTIVE15 remains inactive until dates are set.
  info:    Configured 4 non-overlapping Kenya delivery zones and 0 shipping options.
  info:    Finished executing script.
  ```
- Authenticated review in Medusa Admin at port `9000` found the fulfilled and canceled test orders in the order list. The fulfilled order detail shows captured payment, a fulfillment record, fulfilled items, and “Mark as shipped” / “Mark as delivered” actions; the canceled order detail shows canceled status. The canceled order has no refund record and its payment status is `partially_captured`, not refunded.
- The built-in order detail does not render the custom `discreet_packaging` field or the selected delivery method, even though prior Admin API verification returned `discreet_packaging=true` and the shipping method. This portion of the Phase 2 Admin gate remains open; custom Admin UI is still deferred to Phase 6 by the owner's scope correction.
- `order_01M8GYENN3SC6H1ZY95FMMSPEN` exists in the local development database configured by `apps/backend/.env`. Unit tests use test doubles/in-memory state; HTTP integration tests use temporary `...-integration-1` databases; Playwright uses the local Medusa server and its `DATABASE_URL`; Meilisearch integration uses a disposable index. The earlier Admin URL/filter that showed zero orders was not recorded, so the exact cause cannot be proven from available evidence.
- Viewport screenshots were saved for cart, checkout address, and checkout payment at `390x844` and `1440x900`. `docs/inspo/` contains no cart or checkout reference, so these are proposed layouts for owner review rather than comparative screenshots. No confirmation screenshot exists because the automated flow stops at Paystack and the owner will perform the manual test-card payment.

Phase 2 remains open. Do not start Phase 3 until the owner approves the cart/checkout layouts, completes the manual Paystack test payment, and explicitly says GO. The custom Admin display of discreet packaging and shipping method also remains unresolved within the current Phase 2 scope.

## Phase 2 refund cancellation follow-up

Verified locally on 2026-11-28:

- Added an override for `POST /admin/orders/:id/cancel`. It prepares refunds for captured balances first, verifies that every expected refund was returned by Medusa's Payment Module, and only then invokes Medusa's cancellation workflow. This prevents Medusa's built-in refund step from swallowing a provider error and canceling an order anyway.
- A completed order is blocked with returns guidance. An order with an active fulfillment is also blocked before requesting a refund, with the response: `Orders with active fulfillments cannot be canceled. Use the returns process for fulfilled orders.`
- Paystack's Payment Module refund amount can arrive as Medusa's `{ value, precision }` amount object. `toSubunits` now reads its `value` and still rejects invalid precision, non-positive values, and unsafe integers.
- Full Paystack HTTP integration output:
  ```
  PASS integration-tests/http/paystack-webhook.spec.ts (149.789 s)
      ✓ verifies and processes Paystack webhooks idempotently (41841 ms)
      ✓ refunds captured payments before cancellation and exposes the refund in Admin (11197 ms)
      ✓ blocks cancellation after fulfillment without requesting a refund (10246 ms)
      ✓ surfaces Paystack refund failures without canceling or refunding the order (10103 ms)

  Test Suites: 1 passed, 1 total
  Tests:       4 passed, 4 total
  Snapshots:   0 total
  ```
  After the fulfillment error was revised to direct customers to returns, the focused test passed again:
  ```
  PASS integration-tests/http/paystack-webhook.spec.ts (112.092 s)
      ✓ blocks cancellation after fulfillment without requesting a refund (11862 ms)
  Test Suites: 1 passed, 1 total
  Tests:       3 skipped, 1 passed, 4 total
  ```
  The successful-cancel test confirms one Paystack refund request, a canceled order with `payment_status=refunded`, and one refund record visible through the Admin order/payment APIs. The failure test confirms the API returns a clear error, the order remains uncanceled and captured, and no refund record is created. The fulfillment test confirms no refund request is made. The integration harness disables the Admin UI; these results verify the authenticated Admin APIs, not a visual Admin UI session.
- `pnpm test` passed: backend Vitest `8` files / `52` tests; storefront Node tests `2` / `2`. Node emitted a non-fatal `MODULE_TYPELESS_PACKAGE_JSON` warning for `src/lib/util/inventory.ts`, which it reparses as ESM.
- `pnpm --filter @dtc/backend exec tsc --noEmit` and `pnpm --filter @dtc/storefront exec tsc --noEmit` both passed. `pnpm --filter @dtc/storefront lint` passed with no warnings. `pnpm check:no-mocks` reported `No obvious hardcoded commerce fixtures or literal commerce values found.`
- Latest backend lint exits `0` with `0` errors and `24` warnings, all Medusa's `no-service-mutations-in-api-route` rule:
  - Looks: 7 direct service mutations in Admin CRUD routes.
  - Reviews: 4 in Admin CRUD and Store review creation routes.
  - Wishlist: 5 in Admin and Store CRUD routes.
  - Search History: 8 in Admin and Store CRUD routes.
  - No current backend lint warnings concern hooks, accessibility, unused code, or types. The remaining warnings are existing direct service mutations in the custom-module CRUD APIs; moving them requires separate workflow steps and is outside this refund fix.

### PostgreSQL index audit

The repo's `supabase-postgres-best-practices` skill could not be activated: the session skill loader reported it unavailable. The migration definitions and live `luxe_lace` schema were reviewed directly. The database query ran inside `BEGIN READ ONLY` / `ROLLBACK`; no schema changes were made.

- Active-row partial uniqueness: `luxe_look_item(look_id, position)`, `luxe_review(customer_id, order_id, product_id)`, and `luxe_wishlist_item(customer_id, product_id)`.
- Query-oriented partial composites: `luxe_review(product_id, status)`, plus `luxe_search_history_entry(customer_id, created_at)` and `(session_id, created_at)`.
- Confirmed primary-key indexes and Medusa-generated `deleted_at IS NULL` indexes on the four custom tables. The latter are low-selectivity for active-row reads; they were retained because they are framework-generated and no measured query plan justified a migration.
- Checked that composite indexes put equality/filter columns before the `created_at` ordering column and that uniqueness is limited to active rows so soft-deleted records do not block new entries.

### Owner manual Paystack test still required

A temporary Cloudflare Quick Tunnel has been installed and started for the owner-authorized manual test; see **Temporary Admin test tunnel** below. The hosted Paystack page must not be bypassed. For the owner's manual test:

1. Run the backend with `PORT=19000`, `PAYSTACK_PUBLIC_KEY`, and `PAYSTACK_SECRET_KEY` configured. Do not configure a separate webhook secret.
2. Use the already-running temporary tunnel forwarding to `http://127.0.0.1:19000`; do not start another tunnel.
3. In Paystack test mode, open [Developers > API configuration](https://dashboard.paystack.com/v2/developers/api-configuration) and save `https://<tunnel-host>/hooks/payment/luxe-paystack_paystack` as the webhook URL.
4. Complete checkout using card `4084 0840 8408 4081`, CVV `408`, and any future expiry date. Confirm the storefront reaches order confirmation; in Medusa Admin, confirm the order is captured and the selected shipping method/discreet-packaging data are present through the Admin API. Send the resulting order ID for Admin UI review.

Paystack references checked for this follow-up:

- https://paystack.com/docs/v2/developer-tools/integration/webhooks
- https://paystack.com/docs/v2/gh/payments/channels/cards

Phase 2 remains open. No cart/checkout layout changes were made, no Admin UI result is claimed from the integration harness, and Phase 3 has not started.

## Temporary Admin test tunnel

Owner-authorized, test-only exposure of the local Medusa backend/Admin on port `19000`:

- Selected Cloudflare Quick Tunnel; it does not require an account or domain. Cloudflare documents that the temporary hostname stops working when the `cloudflared` process stops, but anyone with the URL can reach the local service. The tunnel must only remain running for the owner test.
- Platform verified as Ubuntu `26.04`, `x86_64`. Cloudflare's official latest release API reports `cloudflared` `2026.11.2`; the Linux amd64 binary SHA-256 is `56f13335143ec0e22772963290683a84a04114a35ec64cbc794a4d39ff9bb8cf`. Install locally under `~/.local/bin` after checking that digest; no application dependency or lockfile is added.
- Paystack key checks found `pk_test_` and `sk_test_` only in the root environment. No live key values were printed, copied, or used. The Admin login uses a separate randomly generated, strong temporary password; credentials are not written to tracked files.
- Local and tunneled `/health` returned HTTP `200`, tunneled `/app/login` returned HTTP `200`, and an unsigned webhook POST was rejected with HTTP `401`. Admin credentials authenticated locally; after reloading the Orders page, the Admin UI rendered its order list. The temporary Vite optimized-dependency error on the first load cleared on reload.
- Keep the tunnel active only while the owner performs the manual test. Its generated hostname is shared in the session rather than recorded here because it stops working when the process exits.
- Official documentation:
  - https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/
  - https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/
  - https://github.com/cloudflare/cloudflared/releases/tag/2026.11.2
  - https://api.github.com/repos/cloudflare/cloudflared/releases/latest
  - https://docs.medusajs.com/resources/medusa-cli/commands/user

### Temporary storefront tunnel for owner mobile checkout (2026-11-28)

- The storefront runs on port `8000`; its temporary Cloudflare tunnel forwards to `http://127.0.0.1:8000`. The existing backend tunnel forwards to port `19000`.
- The storefront's local environment points `NEXT_PUBLIC_MEDUSA_BACKEND_URL` at the backend tunnel and `NEXT_PUBLIC_BASE_URL` at the storefront tunnel. Medusa `STORE_CORS` and `AUTH_CORS` allow only the exact storefront tunnel origin, and Next.js `allowedDevOrigins` is set to that exact hostname.
- The approved catalog seed was run with `BACKEND_URL` set to the backend tunnel so product images are phone-reachable. It created `0` of `15` products, `0` categories, `0` inventory levels, `0` of `3` looks, `0` of `3` promotions, and `0` shipping options; it updated approved product image URLs and reindexed `15` products.
- Verification: storefront `/ke` and `/ke/store` returned HTTP `200`; backend `/health` returned HTTP `200`; the CORS preflight returned HTTP `204` with the exact storefront origin; the catalog HTML contained `0` localhost static-image URLs and the representative backend-tunnel image returned HTTP `200`.
- These host/CORS settings, the Next dev-origin entry, and the media URLs are temporary. After the owner test, stop both tunnels, restore the local storefront/backend URLs and prior CORS values, remove the temporary `allowedDevOrigins` entry, and rerun the approved seed with `BACKEND_URL=http://localhost:9000` to restore local media URLs. The active tunnel URLs are shared in the session, not recorded here.
- Backend/security and Playwright-specific skills are not installed in this workspace; configuration was checked against official documentation:
  - https://docs.medusajs.com/resources/troubleshooting/cors-errors
  - https://docs.medusajs.com/resources/references/medusa-config
  - https://nextjs.org/docs/app/api-reference/config/next-config-js/serverActions
  - https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/

### Phase 2 checkout verification (2026-11-29)

- `pnpm test` passed: backend Vitest 8 files / 52 tests; storefront Node tests 2 / 2. Node still emits a non-fatal `MODULE_TYPELESS_PACKAGE_JSON` warning for `src/lib/util/inventory.ts`; Node reparses it as ESM. No application behavior is skipped or suppressed by this warning.
- `pnpm test:e2e` runs `playwright test` without `--pass-with-no-tests`. All 6 tests passed across the configured mobile (390×844) and desktop (1440×900) projects. They cover loaded images on catalog, PDP, cart, and the confirmed order; the out-of-stock `BRA-CLD-BLK-32B`; cart persistence; promo application; Paystack reference, KES currency, and amount; and checkout redirect to Paystack. The hosted Paystack page was not bypassed. The test assertions reported no storefront console errors, page errors, local HTTP failures, or image/font warnings. Mobile dock padding computed to 80px, and the mobile checkout/confirmation delivery summaries passed their non-overlap bounds.
- Full backend HTTP integration run passed: 4 suites / 17 tests, including Looks and mixed-size bundle cart, promotions, custom Admin CRUD, signed Paystack webhook idempotency, and refund-safe cancellation. The signed-webhook integration asserts one order after a valid event, remains at one after a duplicate event, confirms one captured payment, and verifies Admin API visibility. The live Meilisearch facet integration passed 2 / 2 tests.
- `pnpm lint`, `pnpm typecheck`, `pnpm check:no-mocks`, and `git diff --check` passed. The separate `test:integration:modules` command exits 1 because Jest finds no module integration specs; it was not treated as a passing test suite.
- For owner order 6 (`order_01M8HW0T9P6FTXGCTC97GJNQ43`), the captured local backend output contains:
  ```
  http:    POST /store/carts/cart_01M8HVPA71K62N0CZJXF9RT5TW/complete ← - (200) - 2127.421 ms
  http:    GET /store/orders/order_01M8HW0T9P6FTXGCTC97GJNQ43?fields=... ← - (200) - 132.027 ms
  ```
  No `POST /hooks/payment/luxe-paystack_paystack` or `charge.success` line appears for that order in the captured sequence. The evidence therefore does not prove that order 6 was created by the signed webhook; the available request sequence shows Store API cart completion before order retrieval. The isolated integration suite proves the webhook route can independently create an order, but it cannot retroactively establish the origin of the owner's existing order.
- The Admin Orders list was previously verified to show order 6 as captured and not fulfilled. The current fresh browser context redirected to `/app/login`, so no new Admin-detail screenshot or UI-action claim is made here. The selected shipping method and discreet-packaging field are not shown in the built-in order detail; the Phase 5 Admin widget remains a launch blocker as recorded in `PLAN-CHANGES.md`.
- The Phase 1 backend/data/API tests and revised gate evidence are recorded above. Custom Admin UI screens remain deferred to Phase 6 under the proposal in `PLAN-CHANGES.md`; the unmodified baseline `PLAN.md` still lists Admin deliverables and an Admin-screenshot exit gate, so that scope discrepancy requires owner resolution before claiming every baseline Phase 1 item is closed.
- Phase 2 remains open pending signed-webhook provenance for the owner's order (or a new owner-approved real test payment whose signed webhook/order creation is logged), and resolution of the Phase 1 Admin-screen scope discrepancy. Phase 3 has not started.

### Phase 3 Step 0 design tokens and shell review (2026-12-01)

- Applied the design-spec canvas, surface, ink, accent, line, radius, shadow, and type tokens to the shared storefront primitives and existing home, cart, checkout, and confirmation shells. Restyled existing checkout sections to use `surface`, `line`, and `ink` tokens without changing the checkout flow. The mobile dock uses the canonical two-pill layout with a server-cart count; the content reserves 80px at the target viewport and the footer is kept clear of the fixed dock.
- Captured these screenshots in `docs/inspo/`:
  - Home: `phase3-step0-home-mobile-390x844.png`, `phase3-step0-home-desktop-1440x900.png`
  - Cart: `phase3-step0-cart-mobile-390x844.png`, `phase3-step0-cart-desktop-1440x900.png`
  - Checkout: `phase3-step0-checkout-mobile-390x844.png`, `phase3-step0-checkout-desktop-1440x900.png`
  - Confirmation: `phase3-step0-confirmation-mobile-390x844.png`, `phase3-step0-confirmation-desktop-1440x900.png`
  - Mobile dock states: `phase3-step0-dock-search-mobile-390x844.png`, `phase3-step0-dock-profile-mobile-390x844.png`
- Visual deviations for owner review:
  - The supplied `lookbook-mobile.jpg` shows a model-led six-look stage; the current home is still the text-only brand hero. No approved model imagery or Look data was invented.
  - The proposed desktop header has Logo, Shop, Menu, Search, Saved, Account, and Bag. Lookbook and Sale links are not present because corresponding approved destinations were not established; Saved remains disabled until its feature is implemented.
  - Cart, checkout, and confirmation have no dedicated reference images. Their screenshots are proposals retaining the existing page/cart-sheet and checkout flow.
  - The existing Search route was captured only to show the active Search dock state. Its basic search form is not the Phase 3 Step 1 history/recommendations/results experience.
  - The Profile dock state currently lands on the existing sign-in view. No new profile feature was introduced.
- Verification on the final Step 0 changes:
  - `pnpm test:e2e`: 6 passed (mobile and desktop; confirmation images asserted with `naturalWidth > 0`, existing checkout/cart images and Store API prices verified, out-of-stock selection checked, and mobile dock padding measured).
  - `pnpm test`: backend 8 files / 52 tests passed; storefront 2 tests passed. Node emits the existing non-fatal `MODULE_TYPELESS_PACKAGE_JSON` warning for `src/lib/util/inventory.ts`.
  - `pnpm lint`, `pnpm typecheck`, `pnpm check:no-mocks`, and `git diff --check` passed.
  - Playwright is configured for one worker because the two browser projects mutate the same local Medusa development database; concurrent runs caused intermittent shared-cart/address state failures. Sequential mobile and desktop runs pass.
- The signed-webhook provenance of owner order 6 remains unproven by the available request log, as recorded above. The screenshots use that order only for the confirmation layout and hide order/contact/address identifiers; this does not assert anything about its webhook origin.
- Step 0 is presented for owner approval. Do not start Phase 3 Step 1 until the owner replies `APPROVED` or sends changes.

### LAN phone preview follow-up (2026-12-01)

- Root cause: starting Next.js dev with its default `0.0.0.0` bind caused the phone's `192.168.18.9` origin to be rejected for dev-only resources. The server logged `Blocked cross-origin request to Next.js dev resource /_next/hmr from "192.168.18.9"`; radio inputs appeared checked, but the client did not update the selected variant or cart action.
- Started the dev server bound directly to the LAN address, with Webpack mode:
  `pnpm --filter @dtc/storefront exec next dev --webpack -p 8000 -H 192.168.18.9`
  Startup output: `▲ Next.js 16.3.8 (webpack)`, `Local: http://192.168.18.9:8000`, `✓ Ready in 820ms`. The cross-origin block warning no longer appeared.
- Readiness output: `LAN storefront HTTP 200`; `LAN Medusa HTTP 200`.
- Mobile browser verification at 390×844 selected a live, in-stock Store API variant and added it to the cart. The browser received `_medusa_cart_id` with `Secure=false` in development, and a Store API cart read contained that exact variant. All 13 PDP and related product images had `naturalWidth: 1856`; there were no page or console errors.
- Verification result:
  ```json
  {
    "viewport": "390x844",
    "origin": "http://192.168.18.9:8000",
    "selectedVariant": {
      "sku": "BRA-CLD-BLK-32C",
      "id": "variant_01M8F5A7RQHXBDHSMY8TXXNM5N"
    },
    "cartCookiePresent": true,
    "cartCookieSecure": false,
    "selectedVariantInCart": true,
    "cartItemCount": 1,
    "loadedImages": "13/13 (naturalWidth 1856)",
    "pageErrors": [],
    "consoleErrors": []
  }
  ```
- Official references used because this repository does not include a Playwright/browser-testing/debugging skill: [Next.js `allowedDevOrigins`](https://nextjs.org/docs/app/api-reference/config/next-config-js/allowedDevOrigins) and [Playwright locators](https://playwright.dev/docs/locators).
- The preview is plain HTTP for same-Wi-Fi testing only. Production cookie security was not changed. Open `http://192.168.18.9:8000/ke` from a device on the same LAN; if the host's DHCP address changes, the preview address must be updated.

## Phase 3 dependency verification

| Package | Exact version | npm publisher / maintainers                       | Last release | Compatibility evidence                                                                                                          | Documentation                                                                                                |
| ------- | ------------- | ------------------------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `nuqs`  | `2.10.3`      | npm maintainer `franky47`; repository `47ng/nuqs` | 2026-11-10   | npm peer dependencies require Next.js `>=14.2.0` and React `>=18.2.0`; this workspace uses Next.js `16.3.8` and React `19.0.5`. | https://nuqs.dev/docs/adapters ; https://nuqs.dev/docs/options                                               |
| `sharp` | `0.35.6`      | npm maintainer `lovell`                           | 2026-11-28   | Apache-2.0; Node `>=20.9.0`; Next.js `16.3.8` declares optional dependency `sharp: ^0.35.4`.                                    | https://nextjs.org/docs/app/api-reference/components/image ; https://nextjs.org/docs/app/guides/self-hosting |

Verified against npm registry metadata and the official Next.js App Router adapter/options documentation before installation. The adapter wraps the application root; URL updates support typed parsers, history behavior, and throttled/debounced updates.

`sharp` was separately verified against npm registry metadata and the installed Next.js optional dependency declaration before installation. Next.js documents self-hosted `next/image` optimization for production; this is required to avoid sending the unoptimized multi-megabyte Medusa source images to catalog browsers.

| `lighthouse` | `13.6.0` | npm maintainers `paulirish`, `hoten`, and `lusayaa` | 2026-10-27 | Apache-2.0; Node `>=22.19`, satisfied by Node `24.22.0`; Chrome is installed at `/usr/bin/google-chrome`. | https://developer.chrome.com/docs/lighthouse/overview |

Verified against npm registry metadata and the official Lighthouse overview before using `pnpm dlx` for a production-build mobile audit. No dependency manifest or lockfile change is required.

## Phase 3 production image and final gate (2026-12-01)

- The production optimizer's `400 "url" parameter is not allowed` response was caused by Next.js 16 blocking optimizer fetches to the configured Medusa host because `192.168.18.9` resolves to a private IP. `apps/storefront/next.config.js` now allows only the configured Medusa host, port, and `/static/**` path, with no query string. `dangerouslyAllowLocalIP` is enabled only when that configured backend host is `localhost`, `127.0.0.1`, or an RFC 1918 IPv4 address; the previous unrestricted `localhost` image pattern was removed.
- Official references: https://nextjs.org/docs/app/api-reference/components/image (remote image patterns, image preload, and blur placeholders); https://nextjs.org/docs/app/api-reference/config/next-config-js/images (remote-pattern host/path/query restrictions).
- The PDP gallery now uses Next.js 16's `preload` prop for its first image (instead of deprecated `priority`) with its existing blur placeholder. The first catalog images use eager loading and `fetchPriority="high"`; Playwright asserts the first catalog image priority and validates loaded images with `naturalWidth > 0`.
- Production verification: `pnpm --filter @dtc/storefront build` passed. The optimizer returned `HTTP 200 image/jpeg 11285 bytes`; backend `/health` and storefront `/ke/store` both returned HTTP 200 after restarting the development servers.
- Catalog LCP hint follow-up (2026-12-01): set `fetchPriority="high"` on the preloaded first catalog image. `pnpm --filter @dtc/storefront build` passed; the targeted catalog URL/filter test passed in both mobile and desktop projects (2 passed). Lighthouse now reports the LCP request as discoverable, priority-hinted, and eagerly loaded.
- Playwright: `pnpm test:e2e` — 24 passed, 8 skipped across mobile and desktop. The 8 skips are existing viewport-specific tests. The Phase 3 suites alone passed 20 tests with 6 desktop skips. This includes the PDP preload/blur check and mobile add-to-bag behavior: after adding, the bag sheet opens with the product visible, so the customer does not need to use browser Back.
- Post-catalog-preload rerun (2026-12-01): `pnpm exec playwright test tests/e2e/phase3-step0.spec.ts tests/e2e/phase3-search-catalog.spec.ts` — exit 0; 20 passed, 6 skipped. The skips are the mobile-only Step 0 tests under the desktop project. The run verifies the first catalog image preload assertion and all current Phase 3 browser assertions in both configured projects.
- Unit/integration checks: `pnpm test` — backend 56/56 and storefront 2/2; `pnpm --filter @dtc/backend test:integration:http` — 4 suites, 20/20; `pnpm --filter @dtc/backend test:integration:meilisearch` — 3/3; `pnpm typecheck` passed; `pnpm check:no-mocks` passed. `pnpm lint` exited 0 with 1 existing backend warning and 5 storefront React-effect warnings. The first HTTP integration attempt conflicted with the dev backend on port 9000; it passed after stopping that server, which was restarted afterward.
- The Paystack secure-URL guard previously threw from a server action, which Next.js redacted in production. It now returns an explicit validation result consumed by checkout. The selected-variant query is also gated until hydration, preventing the production hydration mismatch when reloading a PDP with `v_id`.
- Lighthouse mobile production results vary between runs. Following the catalog priority-hint change, the latest rerun (2026-12-01) scored Performance 52 and Accessibility 96, with FCP 1.0 s, LCP 5.3 s, TBT 2,190 ms, CLS 0.003, and Speed Index 2.7 s. Earlier audits scored Performance 42–51; the LCP request is now discoverable, priority-hinted, and eagerly loaded, but main-thread work remains high. The required Performance >=90 gate is **not met**; Phase 3 is not signed off and Phase 4 has not started.
- Remaining known gaps: signed-in wishlist persistence has authenticated Store API coverage but no signed-in browser reload test. All 15 seed image files exist, but several products share images; Relaxed Cotton Boxer Shorts still uses `seamless-panties-bikini.jpeg`, so its product-image mismatch needs an owner-supplied asset.

## Phase 3 re-verification and performance follow-up (2026-12-01)

- Replaced the search adapter's browser-side Medusa JS SDK transport with the installed Medusa InstantSearch adapter's documented custom requester. It retains the publishable API key and `_medusa_locale` cookie header and validates the response envelope against the adapter's installed `SearchResult` type. References: https://docs.medusajs.com/resources/instantsearch and https://nextjs.org/docs/app/guides/package-bundling.
- `pnpm --filter @dtc/storefront build` passed. `pnpm typecheck` passed. The focused search/catalog Playwright spec passed on both configured projects: 14/14 tests.
- Full Playwright output: `E2E_STOREFRONT_URL=http://localhost:8000 pnpm test:e2e` — 34 tests discovered, 32 passed, 2 skipped. The two skips are the existing mobile and desktop order-confirmation image test, conditionally skipped because `E2E_CONFIRMED_ORDER_ID` is unset; no tests were skipped or weakened in this change. A synthetic confirmed-order fixture is still required to make the full browser suite skip-free.
- Unit suites: `pnpm test` — backend 56/56 and storefront 2/2. Backend HTTP integration: `PORT=19001 pnpm --filter @dtc/backend test:integration:http` — 4 suites, 20/20 tests. `pnpm check:no-mocks` passed with `No obvious hardcoded commerce fixtures or literal commerce values found.`
- `pnpm lint` exited 0 with one backend step-id warning and six existing React effect warnings in search, catalog, and saved pieces. No lint errors.
- Mobile Lighthouse 13.6.0 on the rebuilt production app (simulated throttling): catalog Performance 48, Accessibility 96 (FCP 1.0 s, LCP 5.9 s, TBT 3,480 ms, CLS 0.003, Speed Index 3.2 s); search Performance 60, Accessibility 96 (FCP 1.0 s, LCP 4.7 s, TBT 1,120 ms, CLS 0, Speed Index 1.4 s). The catalog LCP resource is discoverable, eager, and priority-hinted, but Lighthouse reports about 2.2 s resource-load delay. The shared `1leir3_v4kspk.js` chunk accounts for about 4.5 s of catalog scripting and 1.9 s on search in this audit. The transport change did not bring either page close to the Performance >=90 gate.
- The signed-in customer browser fixture now passes wishlist and search-history persistence in both viewports. The image audit still needs an owner-supplied replacement for Relaxed Cotton Boxer Shorts, whose seed points to `seamless-panties-bikini.jpeg`.
- Phase 3 is **not signed off**: Lighthouse performance is below target, the full E2E run has two environment-gated order-confirmation skips, and the boxer-shorts image mismatch remains. Phase 4 has not started.
- Lazy-loading follow-up: the catalog quick-add sheet (including Vaul and the cart sheet) now loads only after a customer opens quick-add. The production build passed, the focused search/catalog spec passed 14/14, and the full E2E run passed 32 tests with the same two environment-gated confirmation skips. The change follows https://nextjs.org/docs/app/guides/lazy-loading.
- Latest mobile Lighthouse after lazy-loading: catalog Performance 50 and Accessibility 96 (FCP 1.0 s, LCP 5.7 s, TBT 2,800 ms, CLS 0.003, Speed Index 2.4 s); search Performance 65 and Accessibility 96 (FCP 1.0 s, LCP 4.5 s, TBT 810 ms, CLS 0, Speed Index 1.1 s). Catalog Performance remains 40 points below the required threshold; search remains 25 points below it. Neither page passes the Phase 3 Lighthouse gate.

## Phase 3 commitment and production gate follow-up (2026-12-01)

- Commits created: `26927ab` workspace setup, `308bb38` Playwright coverage,
  `fea6710` storefront, `232c8e6` backend, and `0032a01` docs.
- `.env`, `.env.local`, `node_modules`, `.next`, `.medusa`, TypeScript build
  metadata, and test/build output are ignored and were not committed.
- Production build passed for the latest source. `pnpm lint` passed with no
  backend or storefront warnings after the React effect and Medusa step-ID fixes.
- Seed-media dimensions: all nine JPEG files under `assets/seed-media/` are
  1856x2304 at 300 DPI; individual sizes range from 2.2 MB to 3.0 MB. They
  are oversized originals for tile/PDP delivery. `next/image` serves modern
  response formats and dimensions in production, but future admin uploads need
  server-side resize and WebP/AVIF derivation so original quality is retained
  and only delivery derivatives are resized.
- Bundle analyzer: `@next/bundle-analyzer@16.4.6` was installed and verified
  against npm and Next.js documentation. The webpack report was generated
  successfully (`nodejs.html` 1.4 MB, `edge.html` 292 KB); the webpack build
  also attempted Google Fonts and failed network fetch during that one
  run, after report generation. The largest route/module areas included
  8331.js 433 KB, 8774.js 371 KB, Adyen 489 KB, Zod 361 KB, the Medusa JS SDK
  623 KB stat size, and `catalog-experience/index.tsx` 89 KB stat size.
- Lighthouse three simulated-mobile runs per page:

| Page | Run 1 P/A | Run 2 P/A | Run 3 P/A | Median P/A | LCP median | TBT median | CLS median |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Catalog | 41/100 | 45/100 | 48/100 | 45/100 | 6.397 s | 5,043 ms | 0.003 |
| Search | 49/100 | 46/100 | 51/100 | 49/100 | 5.718 s | 3,194 ms | 0.000 |
| PDP | 44/98 | 67/98 | 64/98 | 64/98 | 2.966 s | 2,452 ms | 0.000 |

- Lighthouse top causes: script evaluation/main-thread work remains 6.9 s on
  catalog and 5.2 s on search in the captured runs; `1leir3_v4kspk.js` showed
  5982 ms of scripting on catalog and 4078 ms on search. Unused-JavaScript
  estimates were 67 KiB for catalog and 69 KiB for search. Catalog and search
  remain below the 90 Performance gate.
- Axe: catalog and search passed in the 390x844 mobile project after contrast
  and label fixes; PDP then passed after button-name and contrast fixes. The
  desktop rerun found and fixed nested-interactive cart and side-menu markup.
  Final result: 6/6 Axe tests pass across search, catalog, and PDP on 390x844
  and 1440x900.
- Synthetic confirmed-order fixture: the live Store API has 15 seeded products
  and `pp_luxe-paystack_paystack` is configured. Shipping zones and the
  Nairobi Doorstep Rider option were reconciled through the approved seed
  script. The confirmed-order browser fixture now uses Medusa Admin
  draft-order conversion through the real API, with an in-stock Store API
  variant and the dynamic sales channel/shipping option; no environment
  `E2E_CONFIRMED_ORDER_ID` skip remains.
- The full Playwright suite passed 40/40 at 390x844 and 1440x900 with zero
  skips. The confirmed-order page passed both viewports and loaded its product
  image.
- Latest Lighthouse after navbar search isolation: catalog 44/100,
  search 55/100, and PDP 72/100 with TBT 580 ms. Final three-run medians
  remain below the catalog/search/PDP Performance >=90 gate.
- Backend HTTP integration suites passed; lint, typecheck, unit suites,
  check:no-mocks, and all Axe specs passed.
- Phase 3 remains unsigned until Lighthouse Performance reaches 90 on catalog,
  search, and PDP. Phase 4 has not started.
