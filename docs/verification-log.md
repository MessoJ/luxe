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

| Page    | Run 1 P/A | Run 2 P/A | Run 3 P/A | Median P/A | LCP median | TBT median | CLS median |
| ------- | --------- | --------- | --------- | ---------- | ---------- | ---------- | ---------- |
| Catalog | 41/100    | 45/100    | 48/100    | 45/100     | 6.397 s    | 5,043 ms   | 0.003      |
| Search  | 49/100    | 46/100    | 51/100    | 49/100     | 5.718 s    | 3,194 ms   | 0.000      |
| PDP     | 44/98     | 67/98     | 64/98     | 64/98      | 2.966 s    | 2,452 ms   | 0.000      |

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

## Phase 3 media pipeline preflight (2026-12-01)

- No upload/replacement image-processing pipeline exists yet. The Medusa File
  Module is configured with `@medusajs/medusa/file-local`; no production S3 or
  R2 provider is configured in `apps/backend/medusa-config.ts`. The owner must
  select the production provider before storage integration.
- `assets/seed-media/` contains nine JPEG masters, all 1856x2304 and
  2,200,456–3,101,259 bytes. A repository-wide media inventory found no video
  files. `ffmpeg` and `ffprobe` are available, but video processing is skipped
  because no video is currently needed.
- The existing storefront dependency is Sharp 0.35.6; runtime reports Sharp
  0.35.6 / libvips 8.18.8 with WebP and AVIF output support. No package was
  installed or manifest changed. Full-resolution, no-resize samples were
  generated from `lace-lingerie-set.jpeg` and `seamless-bras.jpeg` at WebP
  quality 92 and AVIF quality 90. File-size comparisons and review sheets are
  presented with the owner approval request; these are proposals, not approved
  production quality settings.
- Before adding Sharp as a backend runtime dependency, npm registry metadata
  was rechecked on 2026-12-02: `sharp@0.35.6`, Apache-2.0, publisher/maintainer
  `lovell`, Node.js `>=20.9.0`, latest release `2026-11-28T19:02:33.435Z`.
  The package's output format and quality options are documented at
  https://sharp.pixelplumbing.com/api-output/. This is the same already-used
  and previously verified version; no new image package is proposed.
- Candidate responsive widths, calculated from current `content-container`,
  catalog grid, PDP gallery, search row, and cart image slots, are awaiting
  owner approval. Admin preview and social-share slots are not currently
  implemented in the storefront; those values remain proposals pending
  approval, not confirmed layout requirements.
- Official implementation references checked:
  - Medusa File Module and provider configuration:
    https://docs.medusajs.com/resources/infrastructure-modules/file
  - Medusa upload workflow:
    https://docs.medusajs.com/resources/references/medusa-workflows/uploadFilesWorkflow
  - Medusa asynchronous event subscribers:
    https://docs.medusajs.com/learn/fundamentals/events-and-subscribers
  - Medusa Admin file upload API:
    https://docs.medusajs.com/api/admin/uploads/upload-files
  - Medusa API route customization guidance:
    https://docs.medusajs.com/learn/fundamentals/api-routes/override
  - Medusa long-running workflows and retries:
    https://docs.medusajs.com/learn/fundamentals/workflows/long-running-workflow
    and https://docs.medusajs.com/learn/fundamentals/workflows/retry-failed-steps
  - Sharp output formats and quality options:
    https://sharp.pixelplumbing.com/api-output/
  - Next.js responsive images, `sizes`, and LCP preload:
    https://nextjs.org/docs/app/api-reference/components/image
- No changes have been made to image handling, upload APIs, jobs, or storefront
  rendering pending approval of widths, quality, and the production file
  provider. Phase 3 remains unsigned; Phase 4 has not started.

## Phase 3 close-out recheck (2026-12-02)

- The backend HTTP integration run initially failed to fetch uploaded originals
  because the local file provider URL targeted the development server instead
  of the integration server. `apps/backend/medusa-config.ts` now derives the
  file provider base URL from `PORT` when `TEST_TYPE=integration:http`; normal
  development and production continue to use `BACKEND_URL`.
- Before that config fallback was added, the complete HTTP integration command
  passed with the equivalent explicit integration URL:

  ```text
  BACKEND_URL=http://localhost:19001 PORT=19001 pnpm --filter @dtc/backend test:integration:http
  PASS integration-tests/http/media-assets.spec.ts (175.841 s)
  PASS integration-tests/http/paystack-webhook.spec.ts (95.855 s)
  PASS integration-tests/http/luxe-promotions.spec.ts (44.451 s)
  PASS integration-tests/http/custom-module-admin.spec.ts (47.702 s)
  PASS integration-tests/http/look-bundle-cart.spec.ts (65.098 s)
  Test Suites: 5 passed, 5 total
  Tests:       21 passed, 21 total
  ```

- After the config fallback was added, the media integration test passed without
  setting `BACKEND_URL`:

  ```text
  TEST_TYPE=integration:http PORT=19001 NODE_OPTIONS=--experimental-vm-modules \
    pnpm --filter @dtc/backend exec jest --silent=false --runInBand --forceExit \
    --testTimeout=180000 --runTestsByPath integration-tests/http/media-assets.spec.ts
  PASS integration-tests/http/media-assets.spec.ts (168.904 s)
  Test Suites: 1 passed, 1 total
  Tests:       1 passed, 1 total
  ```

- Backend typecheck completed with exit code 0. `pnpm --filter @dtc/backend lint`
  reported `No lint issues found.`
- Latest production mobile Lighthouse runs after the prefetch changes:

  | Route   | Performance (3 runs; median) | Accessibility            | LCP (3 runs; median)             | TBT (3 runs; median)              | CLS (3 runs; median)             |
  | ------- | ---------------------------- | ------------------------ | -------------------------------- | --------------------------------- | -------------------------------- |
  | Catalog | 58 / 72 / 69; **69**         | 100 / 100 / 100; **100** | 4.08 / 3.16 / 3.51 s; **3.51 s** | 2093 / 994 / 1047 ms; **1047 ms** | 0.003 / 0.003 / 0.003; **0.003** |
  | Search  | 72 / 76 / 78; **76**         | 100 / 100 / 100; **100** | 3.41 / 2.68 / 2.73 s; **2.73 s** | 826 / 938 / 758 ms; **826 ms**    | 0 / 0 / 0; **0**                 |
  | PDP     | 59 / 80 / 72; **72**         | 98 / 98 / 98; **98**     | 4.24 / 2.93 / 3.84 s; **3.84 s** | 1622 / 582 / 642 ms; **642 ms**   | 0 / 0 / 0; **0**                 |

- The required mobile Performance >=90 gate remains unmet on all three routes.
  Accessibility passes. The E2E, Axe, unit, lint, typecheck, and no-mocks
  results recorded above remain passing; backend HTTP integration is now
  5/5 suites and 21/21 tests passing.
- The production file provider remains undecided (the current configuration is
  `file-local`); video processing remains unnecessary because no seed video was
  found. Phase 3 is **not signed off**, and Phase 4 has **not started**.

## Phase 3 blockers deferred; Phase 4 authorized (2026-12-02)

The owner instructed: “document phase 3 pass blockers- we shall revsit then
start phase 4”. This records an explicit decision to proceed with Phase 4 while
deferring the Phase 3 blockers for later review. It does **not** change the
Phase 3 exit criteria, record Phase 3 as passed, or alter the Lighthouse target.

### Phase 3 status at handoff

- **Still blocked: mobile Lighthouse Performance >=90** on catalog, search,
  and PDP. Latest three-run medians are catalog **69**, search **76**, and PDP
  **72**. The associated accessibility medians are 100, 100, and 98.
- **Still an owner decision: production media storage provider.** The current
  backend is configured for `file-local`; no production S3 or R2 provider has
  been selected. Do not select or configure one without owner input.
- **Verified passing:** the full backend HTTP integration run passed 5/5 suites
  and 21/21 tests; after the test-port configuration correction, the media
  upload/replacement suite passed 1/1 without `BACKEND_URL`. Backend typecheck
  passed and backend lint reported `No lint issues found.` The earlier Phase 3
  records contain the latest full Playwright (40/40, zero skips), Axe (6/6),
  unit, no-mocks, bundle, and production Lighthouse evidence.
- Phase 3 remains **unsigned** pending revisit of its open items. No Phase 3
  pass is claimed here.

### Phase 4 precondition and authorization

- Before the backend became unavailable during this session, the Store API
  returned **3 published looks**. Look 01 contained Cloud Seamless Wireless Bra
  and Seamless Bikini Panties at a bundle price of KES 2,550; Look 02 contained
  Floral Scalloped Lace Bralette and Scalloped Sexy Lace Bikini Panties at KES
  2,400; Look 03 contained Festive Tartan Christmas Pajamas and Soft Modal Boy
  Shorts at KES 4,600. Each component product endpoint returned HTTP 200.
  The storefront must use this live count/data, not a hardcoded look count.
- `docs/owner-inputs/looks-and-promotions.md` is absent in this checkout, so
  this live database check confirms the three published looks and their
  components/prices, but cannot independently compare them against that
  missing canonical input file.
- The owner's instruction above is recorded as GO to start Phase 4 while
  explicitly deferring the Phase 3 items. Phase 4 work is limited to its scope;
  Phase 3 remains unsigned and its Lighthouse requirement remains unchanged.

### Skills located and installed for Phase 4

- Installed the official Medusa `building-with-medusa` and
  `building-storefronts` skills from
  https://github.com/medusajs/medusa-agent-skills. The skills registry showed
  5.1K and 4.7K installs respectively; the install reported Safe / 0 alerts
  for both.
- Also installed `nodejs-backend-patterns` from
  https://github.com/wshobson/agents (51.6K registry installs; MIT repository,
  43,116 GitHub stars at verification). It is general Node.js guidance; Medusa
  architecture remains governed by the Medusa skill and official docs.
- Used the existing repository design skills `frontend-design`,
  `vercel-react-best-practices`, and `emil-design-eng`, with
  `docs/design-spec.md` and `docs/inspo/` taking precedence. The repository
  Playwright/browser-testing skill is unavailable; browser verification uses
  the existing project test setup and integrated browser tools instead.
- Official Medusa references used for this phase include:
  https://docs.medusajs.com/resources/infrastructure-modules/file and
  https://docs.medusajs.com/learn/fundamentals/api-routes/override.

### Phase 4 dependency and live-data preflight (2026-12-02)

- Live Store API verification after backend restart returned HTTP 200 and
  exactly 3 published looks (Look 01–03). Their component products also
  returned HTTP 200. Bundle prices were KES 2,550, KES 2,400, and KES 4,600.
  Look-level `hero_image_url` is null for all three; product categories also
  resolve to null. The stage must not fabricate either category or hero media;
  it can derive available piece tabs from the live LookItem labels and product
  photos until approved look imagery/categories are available.
- The project already has `embla-carousel-react@8.6.0`, `vaul@1.1.2`, and
  `@medusajs/js-sdk@2.23.1`. Before adding Motion, npm metadata was verified:
  `motion@14.14.0`, MIT, npm publisher `popmotion <mattgperry@gmail.com>`,
  maintainers `popmotion` and `motionone`, latest release
  `2026-11-13T14:49:15.222Z`. Official React documentation:
  https://motion.dev/docs/react. No install was performed before this entry.
- Motion is being added for the Phase 4 stage interaction; use the smaller
  lazy-feature API where possible because the Phase 3 mobile Performance gate
  remains open.
- Phase 4 is **in progress** under the owner's explicit instruction to defer
  Phase 3 blockers and proceed. The original Lighthouse threshold and the
  unsigned Phase 3 status remain unchanged.

### Phase 4 Admin SDK and File Module verification (2026-12-02)

- `@medusajs/js-sdk@2.23.1` was verified on npm before adding it as a direct
  backend dependency. It matches the installed Medusa `2.23.1` packages; npm
  reports the pinned release timestamp as `2026-11-26T15:05:49.360Z` and
  publisher `GitHub Actions <npm-oidc-no-reply@github.com>`. A
  `2.23.2-preview-20261201140510` prerelease was published on
  `2026-12-01T14:15:03.438Z`; the project remains pinned to the matching
  stable Medusa release.
- Official Medusa references verified:
  - Admin UI routes and `defineRouteConfig`:
    https://docs.medusajs.com/learn/fundamentals/admin/ui-routes
  - Admin routing and TanStack Query guidance:
    https://docs.medusajs.com/learn/fundamentals/admin/routing
  - Admin SDK and custom API requests:
    https://docs.medusajs.com/learn/fundamentals/admin/tips
  - File Module upload API:
    https://docs.medusajs.com/api/admin/uploads/upload-files
  - `sdk.admin.upload` methods:
    https://docs.medusajs.com/resources/references/js-sdk/admin/upload
- The configured File Module provider is still `file-local`. This is suitable
  for local verification only; the production provider remains an owner
  decision, as recorded above.

### Phase 4 media and bundle-cart verification (2026-12-02)

- Fixed the seed reprocessing order: media assets are registered before product
  metadata is synchronized. Also made metadata equality insensitive to JSON
  object-key ordering; the prior order-sensitive comparison caused repeated
  `product.updated` events. The successful run ended with
  `Finished executing script.`
- Command:
  `pnpm --filter @dtc/backend exec medusa exec src/scripts/reprocess-luxe-media.ts`
  Result: **9 unique seed masters processed**, each with **18 WebP/AVIF
  derivatives** (162 derivatives total). Store API verification returned
  `MATCHING 15/15; READY 15/15`: each seeded product's thumbnail has matching
  ready derivative metadata.
- Reprocessed master and derivative sizes from the script's raw output:

  | Master                         | Original bytes | Dimensions | 18 derivatives, total bytes |
  | ------------------------------ | -------------: | ---------- | --------------------------: |
  | `seamless-panties-bikini.jpeg` |      2,284,769 | 1856x2304  |                     623,064 |
  | `seamless-thongs.jpeg`         |      2,200,456 | 1856x2304  |                     510,020 |
  | `satin-pajamas.jpeg`           |      2,491,692 | 1856x2304  |                     956,515 |
  | `christmas-pajamas.jpeg`       |      3,070,159 | 1856x2304  |                   1,828,044 |
  | `lace-lingerie-set.jpeg`       |      3,101,259 | 1856x2304  |                   1,694,738 |
  | `boob-tape-kit.jpeg`           |      2,485,607 | 1856x2304  |                     834,955 |
  | `gstring-gift-package.jpeg`    |      2,754,782 | 1856x2304  |                   1,186,842 |
  | `seamless-bras.jpeg`           |      2,258,959 | 1856x2304  |                     656,479 |
  | `period-care-package.jpeg`     |      2,550,670 | 1856x2304  |                     997,978 |

- Sample product-tile variant output: `seamless-bras.jpeg` master 2,258,959
  bytes; 384px WebP 15,648 bytes and AVIF 17,058 bytes. The browser check
  found all 6 home-stage images using stored `pdpGallery` derivatives with
  explicit width, height, and responsive `sizes`; no stage image lacked
  metadata. Font preload warnings remain in the dev browser log.
- Fixed cart delivery progress to use Medusa's cart-level `item_total`
  (discounted and tax-inclusive) instead of summing line-item totals that are
  not guaranteed in the Store API response. The bundle-cart E2E now verifies
  this subtotal against the persisted bundle items and settings.
- Phase 4 browser command:
  `pnpm exec playwright test tests/e2e/phase4-lookbook.spec.ts --project=mobile --project=desktop`
  Raw result: `12 passed (1.1m)`; all six cases passed in both projects,
  including keyboard navigation, composed-piece hotspot selection, Cloud bra
  stock filtering, bundle-price persistence after reload, serious/critical Axe
  checks, and reduced-motion behavior.
- Backend bundle-cart command:
  `PORT=9003 pnpm --filter @dtc/backend test:integration:http --runTestsByPath integration-tests/http/look-bundle-cart.spec.ts`
  Raw result: `PASS integration-tests/http/look-bundle-cart.spec.ts
(73.521 s)`, `Test Suites: 1 passed, 1 total`, `Tests: 1 passed, 1 total`.
  The output also contained non-failing `Connection Error: Connection ended
unexpectedly` log lines.
- Other verification: `pnpm typecheck` passed; `pnpm --filter @dtc/backend
lint` reported `No lint issues found.`; `pnpm --filter @dtc/backend build`
  reported `Backend build completed successfully (33.20s)` and `Frontend build
completed successfully (57.13s)`; storefront unit tests reported 5 passed,
  0 failed, 0 skipped; `pnpm --filter @dtc/storefront lint` exited 0; and
  `pnpm check:no-mocks` reported `No obvious hardcoded commerce fixtures or
literal commerce values found.`
- This is progress evidence, **not Phase 4 sign-off**. The full cross-phase
  Playwright suite and Home Lighthouse/screenshot comparison were not rerun
  here. Phase 3 remains unsigned, and Phase 5 has not started.

## Phase 5 authorization and Admin order widget (2026-12-04)

- The owner instructed: "Work on phase 5 and document this decision". Phase 5
  implementation is authorized to begin while the Phase 3 and Phase 4 exit
  gates remain open. This sequencing exception is recorded in
  [PLAN-CHANGES.md](./PLAN-CHANGES.md); it does not mark either earlier phase
  passed, waive its exit criteria, or authorize Phase 6.
- Available repository skills: `building-storefronts`,
  `building-with-medusa`, and `nodejs-backend-patterns`. Used
  `building-with-medusa` and `nodejs-backend-patterns` for this Admin widget
  slice. No dedicated security, payments, webhooks, Admin customization, or
  Playwright skill is installed.
- Official Medusa references verified for the widget:
  - https://docs.medusajs.com/learn/fundamentals/admin/widgets
  - https://docs.medusajs.com/resources/admin-widget-injection-zones
  - https://docs.medusajs.com/learn/fundamentals/admin/tips
- Added a read-only `order.details` Admin widget at
  `apps/backend/src/admin/widgets/order-fulfillment-summary.tsx`. It requests
  the order's persisted `metadata.discreet_packaging` and selected
  `shipping_methods.name` through the Admin SDK, renders an explicit loading
  and error state, and treats missing historical values as "Not recorded".
  Added a Playwright Admin journey that creates a synthetic order with the
  packaging flag through the Admin API, signs into Medusa Admin, and checks
  both displayed values.
- Extended `apps/backend/integration-tests/http/paystack-webhook.spec.ts` to
  set the packaging flag in the test cart and assert both values are present
  in the Admin order-detail API response after payment.
- Validation:
  - `pnpm --filter @dtc/backend exec tsc --noEmit` — exit 0.
  - `pnpm --filter @dtc/backend lint` — `No lint issues found.`
  - `pnpm --filter @dtc/backend test:unit -- order-fulfillment-summary-data.unit.spec.ts`
    — 1 suite passed, 3 tests passed, 0 failed.
  - `NEXT_PUBLIC_MEDUSA_BACKEND_URL=http://127.0.0.1:9002 E2E_STOREFRONT_URL=http://127.0.0.1:8000 pnpm exec playwright test tests/e2e/phase2-checkout.spec.ts --grep "shows persisted discreet packaging" --reporter=list`
    — 2 passed (mobile and desktop; 26.8s).
  - `pnpm --filter @dtc/backend test:integration:http -- paystack-webhook.spec.ts`
    — 1 suite passed, 4 tests passed, 0 failed (134.472s). The first retry
    collided with the development server on port 9002 (`EADDRINUSE`); stopping
    that server for the integration run resolved the conflict. The harness
    created its isolated integration database successfully.
  - `pnpm --filter @dtc/backend build` — backend build completed successfully
    (29.86s); frontend build completed successfully (42.53s).
  - `pnpm check:no-mocks` — `No obvious hardcoded commerce fixtures or literal commerce values found.`
  - `git diff --check` — exit 0.
  - Local readiness after restarting Medusa: `/health` HTTP 200, `/app` HTTP
    200, and storefront `/ke` HTTP 200.
- Phase 5 remains in progress, not signed off. The order widget is the only
  Phase 5 Admin screen verified end to end so far. The shipment/tracking
  module and Admin screen, returns queue, payment reconciliation screen,
  customer lookup/data-deletion queue, email previews, and full payment,
  tracking, returns, and account journeys remain open. No real Paystack or
  Daraja credentials were used or requested for this widget slice. Phase 3 and
  Phase 4 remain unsigned.
- This is Phase 5 progress, not Phase 5 sign-off. The payment/shipping/account
  lifecycle exit gate remains open; no real Paystack or Daraja credentials were
  used or requested for this read-only Admin slice. Phase 3 and Phase 4 remain
  unsigned.

## Phase 5 shipment tracking and order timeline (2026-12-04)

- Implemented the `luxeOrderTracking` module, shipment table, workflow,
  authenticated customer-owned tracking endpoint, Admin tracking endpoint,
  courier webhook contract, and Medusa Admin Shipments screen. The webhook
  verifies raw-body HMAC-SHA256 with provider-specific environment secrets and
  rejects requests when the secret is not configured. This is a verified
  webhook contract, **not** a live Mtaani or Fargo carrier integration; carrier
  payload mapping and credentials remain unconfigured.
- Shipment milestones are persisted under `events.milestones` as a JSON
  object, and the customer order-detail page reads the authenticated Store API
  response via the Medusa JS SDK. Admin and storefront UI render errors
  explicitly. Duplicate event IDs return the prior shipment without advancing
  status; transitions are limited to the initial `accepted` stage and the same
  or immediately following stage.
- Generated and applied the module migration:

  ```text
  pnpm --filter @dtc/backend exec medusa db:generate luxeOrderTracking
  Generated successfully (Migration20261204203143.ts).

  pnpm --filter @dtc/backend exec medusa db:migrate
  MODULE: luxeOrderTracking
    ● Migrating Migration20261204203143
    ✔ Migrated Migration20261204203143
  Migrations completed
  ```

- Official Medusa references used for module, workflow, route, authentication,
  and Admin route implementation:
  - https://docs.medusajs.com/learn/fundamentals/modules
  - https://docs.medusajs.com/learn/fundamentals/workflows
  - https://docs.medusajs.com/learn/fundamentals/api-routes
  - https://docs.medusajs.com/learn/fundamentals/api-routes/protected-routes
  - https://docs.medusajs.com/learn/fundamentals/admin/ui-routes
- Validation output:

  ```text
  pnpm --filter @dtc/backend exec vitest run tests/luxe-order-tracking.test.ts
  Test Files  1 passed (1)
       Tests  6 passed (6)

  pnpm --filter @dtc/backend exec env TEST_TYPE=integration:http NODE_OPTIONS=--experimental-vm-modules jest --runInBand --forceExit --testTimeout=180000 integration-tests/http/order-tracking.spec.ts
  PASS integration-tests/http/order-tracking.spec.ts (64.704 s)
  Test Suites: 1 passed, 1 total
  Tests:       1 passed, 1 total

  pnpm --filter @dtc/backend exec tsc --noEmit
  exit 0
  pnpm --filter @dtc/backend lint
  No lint issues found.
  pnpm --filter @dtc/storefront exec tsc --noEmit
  exit 0

  pnpm exec playwright test tests/e2e/phase2-checkout.spec.ts --grep "updates shipment milestones" --project=mobile
  1 passed (17.9s)
  pnpm exec playwright test tests/e2e/phase2-checkout.spec.ts --grep "updates shipment milestones" --project=desktop
  1 passed (16.7s)

  pnpm --filter @dtc/backend build
  Backend build completed successfully (31.52s)
  Frontend build completed successfully (58.78s)
  pnpm check:no-mocks
  No obvious hardcoded commerce fixtures or literal commerce values found.
  git diff --check
  exit 0
  ```

- The isolated HTTP integration test uses port 9012 so it does not displace
  the development server on port 9002. It creates a customer-owned test order,
  advances it through the Admin API, checks that the owner can read tracking
  while another customer receives 404, and exercises a signed courier event,
  duplicate delivery, and invalid signature.
- The new Playwright journey runs in the existing mobile (390x844) and desktop
  (1440x900) projects. It creates a customer-owned test order, saves accepted
  and packing milestones in Medusa Admin, then confirms packing appears in the
  customer's order details. The first cold Next.js compile exceeded the test's
  default timeout; the warmed rerun passed on both viewports.
- Phase 5 remains in progress and unsigned. Shipment tracking now has a
  verified module, workflow, API, Admin UI, customer timeline, and focused
  HTTP/browser tests. Returns and hygiene/refunds, Daraja, payment
  reconciliation, customer data deletion, transactional emails and previews,
  and the full Phase 5 gate remain open. No live carrier, Paystack, or Daraja
  credentials were used. Phase 3 and Phase 4 remain unsigned; Phase 6 has not
  started.

## Phase 5 returns foundations — 2026-12-05

- Added customer return validation to Medusa's native `POST /store/returns`
  route. It requires customer authentication and order ownership, confirmed
  delivery within 14 days, available fulfilled quantity, unused/label and
  hygiene-seal attestations, and a configured return-shipping option. It
  rejects customer-set shipping prices and `receive_now`.
- Added a customer order-detail return request form. It lists the order's
  configured return options through the Medusa JS SDK and falls back to support
  when no option is available. The native Medusa Admin returns workflow remains
  the merchant queue; no separate Admin app or screen was added.
- The repository seed currently defines no `is_return` shipping option. The
  owner has not decided the charge/method for non-defective returns, and the
  fee-free wrong-or-defective route needs a configured zero-cost option and a
  structured reason. These are recorded as open decisions in
  [decisions.md](./decisions.md); the production return policy is not signed
  off. Test orders used in the existing browser journey are not actually
  fulfilled, so a successful real return/refund has not been demonstrated.
- Official Medusa references consulted:
  - https://docs.medusajs.com/resources/commerce-modules/order/return
  - https://docs.medusajs.com/resources/commerce-modules/order/secure-return-creation
  - https://docs.medusajs.com/user-guide/orders/returns
- Verification output:

  ```text
  pnpm --filter @dtc/backend exec tsc --noEmit
  exit 0

  pnpm --filter @dtc/backend lint
  No lint issues found.

  pnpm --filter @dtc/backend exec vitest run tests/luxe-returns.test.ts tests/customer-returns-middleware.test.ts tests/luxe-order-tracking.test.ts
  Test Files  3 passed (3)
       Tests  15 passed (15)

  pnpm --filter @dtc/backend test:integration:http -- --runTestsByPath integration-tests/http/order-tracking.spec.ts
  PASS integration-tests/http/order-tracking.spec.ts
  Test Suites: 1 passed, 1 total
  Tests:       2 passed, 2 total

  pnpm exec playwright test tests/e2e/phase2-checkout.spec.ts --grep "updates shipment milestones" --project=mobile
  1 passed (22.1s)
  pnpm exec playwright test tests/e2e/phase2-checkout.spec.ts --grep "updates shipment milestones" --project=desktop
  1 passed (17.2s)

  pnpm --filter @dtc/storefront build
  ✓ Compiled successfully
  ✓ Finished TypeScript
  ✓ Generating static pages (17/17)

  pnpm --filter @dtc/backend build
  Backend build completed successfully (32.18s)
  Frontend build completed successfully (45.82s)

  pnpm check:no-mocks
  No obvious hardcoded commerce fixtures or literal commerce values found.

  git diff --check
  exit 0
  ```

- The shipment Admin selector now requests the newest 50 orders first so
  current orders remain selectable when the database contains more than 50
  records. The browser test exposed and verified this ordering fix.
- Phase 5 remains unsigned. Returns/refunds are not fully verified, and the
  Daraja provider, payment reconciliation Admin screen, customer data deletion
  queue, transactional emails/previews, and full Phase 5 exit gate remain.

## Phase 5 Daraja payment research — 2026-12-05

- Reviewed Medusa's [Payment Module provider guide](https://docs.medusajs.com/resources/commerce-modules/payment/payment-provider)
  and [custom payment provider reference](https://docs.medusajs.com/resources/references/payment/provider).
  The existing Luxe Paystack provider demonstrates the workspace's provider
  registration and webhook patterns.
- Reviewed Safaricom's official [Daraja Authorization API](https://developer.safaricom.co.ke/apis/Authorization)
  and [M-PESA Express API](https://developer.safaricom.co.ke/apis/MpesaExpressSimulate).
  Safaricom describes STK Push as asynchronous, with results delivered to the
  configured callback URL; PayBill versus Till transaction type must match the
  merchant shortcode configuration.
- No payment/security/webhooks-specific skill is available in this repository.
  The available Medusa backend and storefront skills were used for architecture
  and integration patterns; payment-provider behavior is being checked against
  the official documentation above.
- Daraja go-live approval remains TBD in [decisions.md](./decisions.md).
  No Daraja credentials or shortcode are configured here; do not use live
  credentials or claim a sandbox payment until the owner supplies the approved
  sandbox configuration.
- This is research only; no Daraja provider or reconciliation screen has been
  implemented or verified. Phase 5 remains unsigned.

## Phase 5 Daraja provider wiring — 2026-12-06

- Continued the existing Daraja provider foundation: registered it with the
  Medusa Payment Module only when all `DARAJA_*` settings are present, and
  added the sandbox-oriented environment variable names to `.env.example`.
- The Kenya region seed now retains existing payment providers and appends the
  configured Paystack and Daraja providers. Checkout passes the shipping
  address phone number as provider input and refuses M-Pesa initiation when it
  is missing.
- Added callback middleware that loads the referenced Medusa payment session,
  checks its provider and Daraja `CheckoutRequestID`, and passes its stored
  amount/currency/session ID to the provider before the provider queries
  Safaricom. The provider continues to leave authorization pending until the
  verified query confirms success.
- Medusa contract references: [Payment Module Provider](https://docs.medusajs.com/resources/commerce-modules/payment/payment-provider)
  and [custom payment provider reference](https://docs.medusajs.com/resources/references/payment/provider).
  Safaricom references from the prior research entry remain applicable.
- At this initial wiring stage, Daraja credentials and shortcode had not yet
  been configured. No sandbox transaction was attempted. This was progress,
  not Phase 5 completion; see the later enablement entry below.
- Type checks: `pnpm exec tsc --noEmit -p apps/backend/tsconfig.json` — exit
  0, no diagnostics; `pnpm exec tsc --noEmit -p
apps/storefront/tsconfig.json` — exit 0, no diagnostics. No tests were run
  in this turn.

## Phase 5 branded Admin payments — 2026-12-06

- Added a Luxe payments Admin route and API for card/M-Pesa payment sessions,
  showing live amounts and states and allowing pending sessions to be checked
  again through Medusa's `authorizePaymentSession` flow. Added a Luxe payment
  summary widget on order details and a text wordmark to the existing custom
  Looks, Shipments, Storefront Settings and order widgets.
- Mobile screenshots showed that the desktop table hid session actions on
  narrow screens. Replaced the mobile view with stacked rows; the final
  E2E screenshots are under `test-results/phase5-payment-admin-*` at 390x844
  and 1440x900. No Admin-specific inspiration image exists; the layout follows
  the owner's request for branded Admin extensions and Medusa UI components.
- Added [phase5-payment-admin.spec.ts](../tests/e2e/phase5-payment-admin.spec.ts).
  `NEXT_PUBLIC_MEDUSA_BACKEND_URL=http://127.0.0.1:9002 pnpm exec playwright test
  tests/e2e/phase5-payment-admin.spec.ts` — **2 passed** (mobile and desktop).
  Backend and storefront TypeScript checks both exited 0; `git diff --check`
  exited 0.
- References: [Medusa Admin development](https://docs.medusajs.com/learn/fundamentals/admin)
  (the stock Admin logo/global chrome cannot be rebranded), [Admin UI routes](https://docs.medusajs.com/learn/fundamentals/admin/ui-routes),
  and [Playwright test intro](https://playwright.dev/docs/test-intro). The repo
  has no Playwright-specific skill; this E2E was added at the owner's request.
- At the time of this entry, automatic approval review had rejected exposing
  the full local Medusa backend publicly for a callback URL. The owner later
  approved the temporary tunnel and it was configured in the following entry.
  No Safaricom transaction was made.

## Phase 5 Daraja enablement and Admin E2E — 2026-12-06

- The owner confirmed the shortcode is a Till. Set
  `DARAJA_TRANSACTION_TYPE=CustomerBuyGoodsOnline` in the local environment
  and `.env.example`; no credential values were written to tracked files.
- After the tunnel exposure risk was explained, the owner explicitly approved
  a temporary tunnel. Started Cloudflare Quick Tunnel to the local backend,
  configured its origin in local `.env`, and verified its `/health` endpoint:
  HTTP 200. The callback route adds `/hooks/payment/luxe-daraja_daraja` and the
  payment-session query parameter. The tunnel is temporary and exposes the
  local backend while its process remains running.
- Sent a deliberately unbound callback through the public hook; it returned
  HTTP 400, confirming an unknown payment session cannot be accepted. This was
  not a Safaricom transaction.
- Ran `pnpm --filter @dtc/backend exec medusa exec
  ./src/scripts/seed-luxe-catalog.ts` — exit 0. It linked the configured
  providers to Kenya/KES and reindexed 15 products. The Admin API then showed
  `pp_luxe-daraja_daraja` and `pp_luxe-paystack_paystack` for the Kenya/KES
  region.
- Final Admin E2E command:
  `NEXT_PUBLIC_MEDUSA_BACKEND_URL=http://127.0.0.1:9002 pnpm exec playwright test
  tests/e2e/phase5-payment-admin.spec.ts` — 2 passed, mobile and desktop. It
  verifies the registered Daraja provider, its Kenya/KES availability, and
  that the branded payment screen matches session IDs and pending counts from
  the Admin API. Screenshots are at 390x844 and 1440x900. No Admin-specific
  reference image exists; the layout follows the owner's approved request and
  Medusa UI component guidance.
- E2E output:

  ```text
  Running 2 tests using 1 worker
  ✓ [mobile] shows provider sessions from the Admin API
  ✓ [desktop] shows provider sessions from the Admin API
  2 passed (25.8s)
  ```
- Backend and storefront TypeScript checks exited 0; `git diff --check`
  exited 0. A sandbox STK transaction was not initiated, so Safaricom payment
  confirmation remains unverified. The tunnel is temporary; replace its
  callback origin with the production backend URL before go-live.

## Phase 5 Admin brand extension — 2026-12-07

- The owner asked for the Admin UI to show Luxe & Lace branding rather than
  Medusa. Added a pnpm patch for the pinned `@medusajs/dashboard@2.23.1`
  package that replaces its login, invite, and password-reset marks with the
  Luxe & Lace text wordmark. The Admin remains Medusa Admin; the dashboard
  header already displays the configured store name. The final graphic logo
  remains open.
- Updated the payment Admin E2E to verify the Luxe & Lace label on login and
  use `domcontentloaded` so the mobile test does not wait for unrelated network
  activity before checking the page.
- `NEXT_PUBLIC_MEDUSA_BACKEND_URL=http://127.0.0.1:9002 pnpm exec playwright
  test tests/e2e/phase5-payment-admin.spec.ts --timeout=60000` — **2 passed**
  (mobile and desktop, 27.5s). This checks Admin API data, payment session
  display, and branded login UI at 390x844 and 1440x900.
- The stock logo limitation recorded in the earlier Phase 5 entry is resolved
  for this pinned dashboard version with the package patch. We did not create a
  separate Admin application.

## Phase 5 Admin, customer data, returns, and email previews — 2026-12-07

- Replaced the Medusa-provided English login and invite headings and hints
  through the Admin SDK's supported translation override. No occurrence of the
  stock welcome heading remains in `apps/backend/src/admin` or API source. The
  Admin frontend build completed successfully. The local Admin health endpoint
  returned HTTP 200 after the build.
- RBAC audit: the repository does not register `@medusajs/medusa/rbac`, and no
  custom role/policy workflows or assignments existed at that time. Phase 6a
  later implemented Luxe-owned RBAC without a Medusa license key.
- References: [Medusa Admin translation overrides](https://docs.medusajs.com/learn/fundamentals/admin/translations),
  [RBAC module setup](https://docs.medusajs.com/resources/enterprise/rbac),
  [RBAC permission behavior](https://docs.medusajs.com/resources/enterprise/rbac/concepts).

- Added a branded Admin customer data-deletion request queue backed by a
  Medusa module, customer-authenticated store API, staff-authenticated Admin
  APIs, and workflows. Requests are sequentially idempotent per customer while
  an earlier request is pending or in review. Staff transitions require a note
  and record the reviewer. The queue pages through 50 requests at a time and
  links to the Medusa customer record. Marking a request handled does not erase
  customer or order data; the retention/deletion policy still needs an owner
  and legal decision.
- Added the customer account form to request deletion review. Its status view
  exposes only the customer's own request status and staff resolution note.
- The customer-data deletion request HTTP integration test passed: one test
  verified customer ownership/isolation, sequential idempotency, the Admin
  queue, and transition validation.
- Added a branded Admin review-moderation page using the existing Admin review
  APIs. It shows rating, verified-purchase state, fit feedback, and review
  content. Hiding or rejecting requires a reason; approval uses the existing
  status API. The review list is bounded to 50 entries per page.
- Added branded return and discreet lifecycle-email preview pages. The return
  page surfaces the customer's condition and hygiene-seal attestations and
  uses Medusa's installed Admin SDK to approve or refuse requested returns.
  Physical inspection and refund actions link to the native order workflow.
  Email previews render the same shared template source as the Resend
  notification provider; payment previews correspond to the captured and
  refunded payment events now connected to that provider.
- Added a Medusa Notification Module provider backed by Resend's HTTP API,
  using the native `fetch` API and no additional package. It sends discreet
  templates for `order.placed`, `order.return_requested`, and changed shipment
  milestones, plus payment captured and refunded updates. Customer-provided
  values are HTML-escaped; product data is never interpolated. Delivery hooks
  safely skip until both the API key and verified sender are configured.
- The payment lifecycle subscriber resolves a payment through its linked
  payment collection and order before sending. A first HTTP integration run
  exposed an invalid nested order filter; that query was replaced with the
  installed graph relationship `payment.payment_collection.order`. The rerun
  processed captured payments without subscriber query errors.
- Admin payment reconciliation now validates a pending Luxe payment session
  and runs Medusa's built-in authorization step through a workflow. The route
  no longer mutates the Payment Module directly.
- Shipment events now emit a lifecycle event only when a milestone or delivery
  detail changes. The Admin shipment screen displays the recorded milestone
  history; courier callbacks require provider-specific HMAC signatures and
  deduplicate repeated event IDs.
- The account profile no longer presents a non-persisting email edit form as a
  successful change. The account page explains that email edits are not yet
  available. Collapsed account edit panels now clip their content so they
  cannot cover later actions. Added storefront E2E journeys for customer-owned
  saved addresses and data-deletion request/status.
- The Admin login and Luxe custom pages are branded. Medusa's current Admin
  customization documentation says the built-in dashboard logo, layout, and
  existing page design cannot be replaced through its extension SDK. The core
  Admin shell therefore still carries Medusa branding; fully removing it would
  require a separate dashboard, which conflicts with the current requirement
  to extend Medusa Admin rather than build a new app.
- Verification commands and results:

  ```text
  node_modules/.bin/vitest run tests/luxe-customer-data-requests.test.ts
  Test Files  1 passed (1)
  Tests       2 passed (2)
  ```

  ```text
  pnpm --filter @dtc/backend exec tsc --noEmit
  exited 0
  ```

  ```text
  pnpm --filter @dtc/backend exec vitest run tests/luxe-daraja.test.ts tests/luxe-payment-email.test.ts tests/luxe-resend.test.ts tests/luxe-returns.test.ts tests/customer-returns-middleware.test.ts tests/luxe-order-tracking.test.ts
  Test Files  6 passed (6)
  Tests       33 passed (33)
  ```

  ```text
  PORT=9102 pnpm --filter @dtc/backend test:integration:http --runTestsByPath integration-tests/http/paystack-webhook.spec.ts
  Test Suites: 1 passed, 1 total
  Tests:       5 passed, 5 total
  Includes: pending-session Admin reconciliation, webhook idempotency, successful refund, fulfillment guard, and refund-failure handling
  ```

  ```text
  NEXT_PUBLIC_MEDUSA_BACKEND_URL=http://127.0.0.1:9002 E2E_STOREFRONT_URL=http://192.168.18.9:8010 pnpm exec playwright test tests/e2e/phase5-customer-account.spec.ts --timeout=60000
  ✓ [mobile] customer can request data deletion and see its pending status
  ✓ [mobile] customer can save a shipping address to their account
  ✓ [desktop] customer can request data deletion and see its pending status
  ✓ [desktop] customer can save a shipping address to their account
  4 passed (28.3s)
  ```

  ```text
  NEXT_PUBLIC_MEDUSA_BACKEND_URL=http://127.0.0.1:9002 pnpm exec playwright test tests/e2e/phase5-payment-admin.spec.ts --timeout=60000
  ✓ [mobile] shows provider sessions from the Admin API
  ✓ [desktop] shows provider sessions from the Admin API
  2 passed (41.0s); branded login check confirms “Welcome to Medusa” is absent
  ```

  ```text
  XDG_CONFIG_HOME=/tmp/luxe-config pnpm --filter @dtc/backend build
  Backend build completed successfully
  Frontend build completed successfully
  Lint: 0 errors, 0 warnings
  ```

  ```text
  pnpm --filter @dtc/storefront exec tsc --noEmit
  exited 0
  ```

  ```text
  NEXT_PUBLIC_MEDUSA_BACKEND_URL=http://127.0.0.1:9002 pnpm --filter @dtc/storefront build
  failed: Next.js could not fetch Fraunces and Inter from fonts.googleapis.com because outbound network access is unavailable in this environment
  ```

  ```text
  pnpm --filter @dtc/backend exec vitest run tests/luxe-resend.test.ts tests/luxe-customer-data-requests.test.ts tests/luxe-order-tracking.test.ts
  Test Files  3 passed (3)
  Tests       12 passed (12)
  ```

  ```text
  pnpm --filter @dtc/backend test:integration:http --runTestsByPath integration-tests/http/order-tracking.spec.ts
  Test Suites: 1 passed, 1 total
  Tests:       2 passed, 2 total
  ```

  ```text
  pnpm --filter @dtc/backend test:integration:http --runTestsByPath integration-tests/http/custom-module-admin.spec.ts
  Test Suites: 1 passed, 1 total
  Tests:       8 passed, 8 total
  ```

  ```text
  NEXT_PUBLIC_MEDUSA_BACKEND_URL=http://127.0.0.1:9002 pnpm exec playwright test tests/e2e/phase5-payment-admin.spec.ts --timeout=60000
  ✓ [mobile] shows provider sessions from the Admin API
  ✓ [desktop] shows provider sessions from the Admin API
  2 passed (33.6s) — rerun after the returns actions and email-preview copy
  ```

  The browser journey checks API-backed payment, return, customer-data,
  reviews, and email-preview Admin screens at 390×844 and 1440×900. Screenshots
  are in `test-results/phase5-payment-admin-*`. No Admin reference image exists
  in `docs/inspo/`; the custom screens use Medusa Admin components and its
  responsive shell, with Luxe & Lace branding in the custom views. Backend and
  storefront TypeScript checks both exited 0; `git diff --check` exited 0.
- Recreated the explicitly approved Cloudflare Quick Tunnel at
  `https://eye-mainland-stakeholders-attention.trycloudflare.com`, updated the
  local-only `DARAJA_CALLBACK_URL`, and checked `/health` through the public
  URL (HTTP 200), including after the final backend restart. An unbound callback
  to the public URL returned HTTP 400. The
  tunnel and local backend are currently running. Quick Tunnels are temporary;
  keep the owner-approved process running only while sandbox callback testing
  is needed, and replace it with the production HTTPS backend before launch.
  No Daraja STK transaction was made.
- References: [Medusa modules](https://docs.medusajs.com/learn/fundamentals/modules),
  [Medusa workflows](https://docs.medusajs.com/learn/fundamentals/workflows),
  [Medusa protected routes](https://docs.medusajs.com/learn/fundamentals/api-routes/protected-routes),
  [Medusa Admin UI routes](https://docs.medusajs.com/learn/fundamentals/admin/ui-routes),
  [Medusa Resend integration](https://docs.medusajs.com/resources/integrations/guides/resend),
  [Notification Module](https://docs.medusajs.com/resources/architectural-modules/notification),
  [Medusa events reference](https://docs.medusajs.com/resources/references/events),
  [Medusa Admin customization limits](https://docs.medusajs.com/learn/fundamentals/admin),
  [Medusa Admin return workflows](https://docs.medusajs.com/user-guide/orders/returns),
  [Playwright test intro](https://playwright.dev/docs/test-intro). No dedicated
  Medusa backend/security or Playwright skill is installed in this repository;
  implementation and checks use the installed Medusa 2.23.1 types and these
  official references.
- Phase 5 remains in progress and unsigned. A Paystack test-card checkout and
  the payment webhook/refund integration pass; the complete exit gate still
  needs the owner or providers to supply a Safaricom sandbox test MSISDN for a
  confirmed STK run; verified `RESEND_FROM_EMAIL` before lifecycle mail can be
  received; real Mtaani/Fargo endpoints, webhook secrets, and event mappings;
  the approved return-shipping method/fee and structured wrong-or-defective
  return option; accountant-confirmed VAT/eTIMS treatment; and a data-retention
  rule before a completed deletion request can erase records. Paystack's
  neutral merchant descriptor and Daraja go-live approval are also pending.
  The eligible-item versus hygiene-sealed return gate, real courier delivery,
  received email, and M-Pesa sandbox transaction have not passed. The local
  storefront production build also needs access to Google Fonts or locally
  vendored licensed font files; its TypeScript check passes.

## Phase 5 finish pass — Admin identity and callback route — 2026-12-07

- Patched the installed Medusa Dashboard package through the existing pnpm
  patch so its English login, invite, and reset wordmarks use Luxe & Lace.
  The login and reset wordmarks expose an accessible image role and label.
  This keeps the built-in Admin and all custom Phase 5 views in the same
  dashboard. Updated the lockfile patch hash and checked the patch by reversing
  it and dry-running it forward from a clean copy.
- Updated the local `.env` callback URL to the approved temporary HTTPS tunnel
  host plus `/hooks/payment/luxe-daraja_daraja`. Checked without printing
  secrets that the URL is HTTPS and has the exact payment route, and that the
  transaction type is `CustomerBuyGoodsOnline` with Daraja sandbox selected.
  Added the callback route comment to `.env.example`. No STK request was made.
- Removed Medusa starter placeholder copy from the Privacy, Terms, and Contact
  pages. They now say the page details have not been published. Legal text is
  pending owner/legal review in `docs/decisions.md`, so these pages remain
  incomplete until approved copy and contact details are supplied.
- Removed the remaining storefront "Medusa starter" placeholder notice. The
  built Admin asset scan returned no `Welcome to Medusa` string.
- Verification:

  ```text
  XDG_CONFIG_HOME=/tmp/luxe-config pnpm --config.verify-deps-before-run=false --filter @dtc/backend build
  Backend build completed successfully
  Frontend build completed successfully
  ```

  ```text
  NEXT_PUBLIC_MEDUSA_BACKEND_URL=http://127.0.0.1:9200 pnpm --config.verify-deps-before-run=false exec playwright test tests/e2e/phase5-payment-admin.spec.ts --timeout=60000
  ✓ [mobile] shows provider sessions from the Admin API
  ✓ [desktop] shows provider sessions from the Admin API
  2 passed (44.6s)
  ```

  ```text
  pnpm --config.verify-deps-before-run=false --filter @dtc/backend exec tsc --noEmit
  exit 0
  pnpm --config.verify-deps-before-run=false --filter @dtc/storefront exec tsc --noEmit
  exit 0
  ```

  ```text
  Dashboard patch reverse/forward dry-run: clean
  No Welcome to Medusa in built Admin assets
  No Medusa starter placeholder in storefront source
  git diff --check: exit 0
  git diff --exit-code -- docs/PLAN.md: exit 0
  ```

- Phase 5 remains open: owner sandbox MSISDN for a real STK confirmation;
  verified `RESEND_FROM_EMAIL`; production courier webhook credentials and
  mappings for Mtaani/Fargo; approved non-defective return shipping charge and
  structured wrong/defective return option; accountant/legal confirmation of
  VAT and eTIMS; legal approval for Privacy/Terms/Contact copy; and a data
  retention decision before deletion requests can be completed. The checkout,
  return/refund, carrier-delivery, delivered-email and M-Pesa sandbox exit
  gates are not all demonstrated. At the time of this Phase 5 review, Phase 6
  RBAC had not started.

## Phase 6a Luxe RBAC implementation — 2026-12-07

- Replaced the prior conditional registration of Medusa Enterprise RBAC/Audit
  modules and removed `MEDUSA_LICENSE_KEY` from `.env.example`. Registered
  the custom `luxeAdminAccess` module and generated/applied
  `Migration20261207090944.ts` for roles, assignments, one-time owner claim,
  and audit records.
- Added Owner, Staff, and Support default roles. Staff can manage commerce
  operations; Support can read customer/order records and handle returns;
  refunds, role management, payment reconciliation, and store settings remain
  Owner-only. Custom role permissions cannot exceed the creator's permissions;
  system role names and wildcard custom roles are reserved; the last Owner
  assignment cannot be removed.
- Added fail-closed route authorization for Admin APIs, including Luxe APIs,
  with owner fallback for future/unknown core routes. Added an effective
  permissions endpoint, custom role create/edit/delete and assignment/revocation
  APIs (deletion requires zero assignments), a branded Admin SDK Team access
  page, and request audit records that omit request bodies, query strings, IP
  addresses, and user data.
- Initial Owner bootstrap is bound to `LUXE_INITIAL_OWNER_USER_ID`, a specific
  existing Medusa user ID. The variable is documented in `.env.example`; it
  must be set before the owner can use Admin APIs. System roles are seeded
  idempotently on the first authenticated Admin API request.
- Verification output: backend TypeScript check passed; RBAC unit tests passed
  (3 tests); Admin API integration tests passed (2 tests), including Owner role
  access, Staff/Support denial, effective permissions, denial of `/admin/users`
  to Staff, audit records for allowed/denied requests, and the full custom role
  lifecycle. Medusa backend and Admin frontend build passed. The integration suite logged expected
  connection-closed messages during teardown despite passing.
- Official references reviewed: https://docs.medusajs.com/resources/enterprise/rbac,
  https://docs.medusajs.com/resources/enterprise/rbac/protect-routes,
  https://docs.medusajs.com/resources/enterprise/rbac/define-policies,
  https://docs.medusajs.com/resources/enterprise/rbac/admin-customizations,
  https://docs.medusajs.com/resources/enterprise/audit,
  https://docs.medusajs.com/resources/enterprise/audit/record-api-requests.
  The repository has no dedicated security/RBAC skill; implementation follows
  the locally installed Medusa backend patterns and official references.

### Admin login and RBAC bootstrap follow-up (2026-12-07)

- The configured local owner credentials authenticated successfully against
  `POST /auth/user/emailpass` (HTTP 200). The token identifies
  `user_01M8EWVMDNHC1YQMZREY4C3D2J`. Setting
  `LUXE_INITIAL_OWNER_USER_ID` to that account and restarting Medusa allowed
  the one-time Owner bootstrap; `/admin/users/me` and `/admin/modules` then
  returned HTTP 200.
- The email/password provider source returns “Password should be a string”
  when password is empty or absent. The installed Admin login bundle now
  requires a non-empty password and maps that provider response to “Enter your
  password to continue.” The served Vite module returned HTTP 200 and included
  the new validation text.
- Medusa's installed `/admin/feature-flags` route declares
  `AUTHENTICATE = false`, because the Dashboard reads it before sign-in. The
  Admin RBAC middleware initially blocked it with HTTP 401. Added an exact
  `GET /admin/feature-flags` public-route bypass; after reload, the endpoint
  returned HTTP 200. This exception only exposes Medusa's feature flag values.
- Local Admin checks after the fix: login 200, `/admin/users/me` 200,
  `/admin/modules` 200, `/admin/feature-flags` 200.
- Official references reviewed:
  https://docs.medusajs.com/api/admin/authentication,
  https://docs.medusajs.com/resources/commerce-modules/auth/authentication-route.
  The repository has no dedicated auth/security or browser-testing skill;
  diagnosis used the installed provider source and local Admin API responses.
- Patched the built Dashboard route tree with `HydrateFallback` on the public
  login/reset/invite route group. Reapplied the corrected package patch using
  `pnpm install --offline --ignore-scripts`; the installed package now contains
  both the empty-password validation and public-route fallback. After restart,
  the browser-served `dist/app.js` returned HTTP 200 and contains both changes.

### Phase 6a RBAC user integration and layout follow-up (2026-12-07)

- Moved Team access into the Medusa Admin Settings route tree. The page now
  separates role definitions from audit activity in tabs; custom role
  permissions are grouped and collapsed by area, and role creation asks only
  for a name, description, and selected actions.
- Added a Luxe access panel to the built-in Settings → Users → user detail
  screen. Owners can assign and remove role badges alongside the existing
  user profile. User creation and profile editing remain in Medusa's built-in
  Users screens.
- Used the installed `@medusajs/ui` Tabs, Checkbox, Badge, Button, Container,
  Heading, and Input components. No package was added. The repository has no
  Admin-specific visual reference; layout follows the design spec's Admin
  requirement to extend stock Medusa Admin styling with the Admin SDK.
- Verification: `./node_modules/.bin/tsc --noEmit -p tsconfig.json` from
  `apps/backend` exited 0. Vite transformed
  `src/admin/routes/settings/team-access/page.tsx` (HTTP 200, 74,869 bytes) and
  `src/admin/widgets/user-role-access.tsx` (HTTP 200, 25,319 bytes). Owner API
  requests returned HTTP 200 for `/admin/admin-access/me`,
  `/admin/admin-access/roles`, `/admin/audit-log?limit=50`, and the selected
  user's role assignments. The Admin Settings route returned HTTP 200.
- Browser screenshots, visual viewport comparison, and browser interaction
  testing were not run; the repository does not provide the Playwright/browser
  testing skill required by the project instructions.

### Phase 6a RBAC usability refinement (2026-12-07)

- Simplified the Team access introduction and presented role scope as store work
  areas (products, inventory, customers, fulfilment and returns, and others)
  instead of internal permission resource names. Role definitions remain in
  Settings → Team access; assignments stay with the selected teammate in
  Settings → Users.
- Improved the profile panel's loading, empty, and error states. Role assignment
  stays unavailable until the current assignments load, preventing duplicate
  assignments during the initial request. Owner removal remains confirmed.
- Made the audit tab load its data only when opened, resolve actor IDs to names,
  label endpoint actions in plain language, and show event times in Nairobi.
- Verification: Prettier completed on both changed Admin files;
  `./node_modules/.bin/tsc --noEmit -p tsconfig.json` from `apps/backend`
  exited 0; `git diff --check -- src/admin/routes/settings/team-access/page.tsx
  src/admin/widgets/user-role-access.tsx` exited 0. A local HTTP module probe
  could not run because this execution session denied socket access. No browser
  screenshot or interaction check was performed.


### Phase 6 Full Build, Non-Technical Admin UI/UX Upgrade & End-to-End Verification (2026-12-09)

- **Packages Added**: Zero external npm packages added (verified existing Workspace dependencies `@medusajs/ui`, `lucide-react`, `recharts`, `zod` in workspace `package.json`).
- **Missing Skills Noted (`AGENTS.md` Rule 1/Rule 5)**: `backend / Medusa modules`, `security / webhooks / payments`, `Playwright / browser testing`, and `debugging` skills are not present in `~/luxe/skills`. Implementation followed Medusa v2 Framework docs (`https://docs.medusajs.com`), Next.js App Router docs, Google Consent Mode v2 docs, Meta Conversions API / TikTok Events API reference, and design skills loaded (`frontend-design`, `interface-design`, `supabase-postgres-best-practices`).
- **Backend Typecheck & Unit Suite**:
  - `pnpm --filter @dtc/backend exec tsc --noEmit` -> exited `0`.
  - `pnpm --filter @dtc/backend exec vitest run` -> `19 passed (19)`, `104 passed (104)`.
- **Backend Phase 6 HTTP Integration Tests**:
  - `PORT=19002 pnpm --filter @dtc/backend test:integration:http -- integration-tests/http/luxe-phase6.spec.ts` -> `PASS`, `2 passed, 2 total` (verifies `ContentBlock` + `SaleSchedule` active window enforcement, `ConsentRecord` persistence, Owner-only `/admin/marketing/settings` guard, idempotent server-side `Purchase` CAPI dispatch deduplication by `event_id` without PII/lingerie product names, and Dashboard SQL/DB metric parity).
- **Storefront Build & Unit Checks**:
  - `pnpm --filter @dtc/storefront exec tsc --noEmit` -> exited `0`.
  - `pnpm --filter @dtc/storefront exec eslint .` -> exited `0`.
  - `pnpm --filter @dtc/storefront test` -> `5 passed (5)` (`2` suites).
  - `pnpm --filter @dtc/storefront build` -> Next.js `16.3.8` (Turbopack) production build succeeded.
- **Playwright End-to-End Verification (`mobile` `390x844` + `desktop` `1440x900`)**:
  - `E2E_STOREFRONT_URL=http://localhost:18000 pnpm exec playwright test tests/e2e/phase3-step0.spec.ts tests/e2e/phase3-search-catalog.spec.ts tests/e2e/phase4-lookbook.spec.ts tests/e2e/phase5-payment-admin.spec.ts tests/e2e/phase6-rbac-audit.spec.ts tests/e2e/phase6-promotions-banners.spec.ts tests/e2e/phase6-consent-tracking.spec.ts tests/e2e/phase6-dashboard-reports.spec.ts` -> `50 passed (50)`.
  - Follow-up verification after responsive mobile `LuxePageHeader` stacking tweak (`apps/backend/src/admin/components/luxe-admin-ui.tsx`) and resetting marketing test pixels to `null` (`phase5-payment-admin.spec.ts` + all 4 `phase6-*.spec.ts`): `12 passed (12)` across `mobile` and `desktop`.
- **Visual & Mobile Fixes Verified**:
  - Storefront mobile PDP sticky action bar overlap fixed (`apps/storefront/src/modules/products/components/product-actions/index.tsx`), verified at `390x844`.
  - Storefront cookie consent banner (`390x844`), admin `Store overview`, `Banners & sales`, and `Marketing & pixels` (`390x844` and `1440x900`) visually inspected with live backend/storefront processes running (`:9002` and `:18000`).
  - Ad-platform credentials (`meta_pixel_id`, `meta_capi_token`, `tiktok_pixel_id`, `tiktok_events_token`, `ga4_measurement_id`, `google_ads_*`) remain unconfigured (`null`) in the database pending owner provisioning during final live testing (`docs/decisions.md`).


### Package Verification for 3D Mannequin & Cloth Try-On Simulation (2026-12-09)
- Verified on npm (`npm view three version peerDependencies`, `npm view @types/three version`):
  - `three@0.187.0` (MIT, pure WebGL/Three.js with zero React peer-dependency conflicts with React `19.0.5` / `19.3.1`).
  - `@types/three@0.187.0` (MIT, TypeScript definitions matching `three@0.187.0`).
- Installed in `@dtc/storefront` (`three` dependency, `@types/three` devDependency) and `@dtc/backend` (`three` dependency, `@types/three` devDependency for Admin Studio 3D garment preview).


### Admin Portal UX, Storefront Fixes & 3D Cloth Simulation Verification (2026-12-09)

- **Backend Checks & Production Admin Build**:
  - `pnpm --filter @dtc/backend exec tsc --noEmit` -> exited `0`.
  - `pnpm --filter @dtc/backend exec vitest run` -> `20 passed (20)` test files, `107 passed (107)` tests (including `tests/luxe-garment-3d.test.ts`).
  - `pnpm --filter @dtc/backend build` (`medusa build`) -> `0` lint errors, backend compiled (`82.11s`), Admin dashboard bundle compiled (`123.43s`).
  - `PORT=19002 pnpm --filter @dtc/backend test:integration:http -- integration-tests/http/luxe-phase6.spec.ts` -> `PASS`, `2 passed, 2 total`.
- **Storefront Checks & Production Build**:
  - `pnpm --filter @dtc/storefront exec tsc --noEmit` -> exited `0`.
  - `pnpm --filter @dtc/storefront exec eslint .` -> exited `0`.
  - `pnpm --filter @dtc/storefront test` -> `5 passed (5)` (`2` suites).
  - `pnpm --filter @dtc/storefront build` -> Next.js `16.3.8` (Turbopack) production build succeeded.
- **Playwright End-to-End Verification (`mobile` `390x844` + `desktop` `1440x900`)**:
  - `tests/e2e/phase6-ux-3d-admin.spec.ts` -> `6 passed (6)` (`Owner` landing on `/app/luxe-dashboard`, collapsed `Classic Medusa tools` at bottom, unified workspace tabs, `3D Garment Studio` save + reload persistence, non-owner `Staff` login landing on `/app/shipments`, Hero look thumbnails + autoplay without Play/Pause, removed footer newsletter form, horizontal category `SORT BY` pills, PDP `upper_half` / `lower_half` / `full_set` 3D framing & live color updates, and non-overlapping laptop `cart-sheet` + high-contrast `nav-cart-dropdown`).
  - `tests/e2e/phase4-lookbook.spec.ts` -> `12 passed (12)` (including Axe `0` serious/critical violations across mobile & desktop).
  - `tests/e2e/phase5-payment-admin.spec.ts`, `phase6-rbac-audit.spec.ts`, `phase6-promotions-banners.spec.ts`, `phase6-consent-tracking.spec.ts`, `phase6-dashboard-reports.spec.ts` -> `12 passed (12)`.
  - `tests/e2e/phase3-step0.spec.ts` + `tests/e2e/phase3-search-catalog.spec.ts` -> `26 passed (26)`.
- **Visual Inspection (`390x844` & `1440x900`)**:
  - Verified desktop Hero look thumbnails & autoplay, desktop Try This Look 3D mannequin mix-and-match, desktop PDP 3D viewer, desktop `CartSheet` + `CartDropdown` contrast, mobile Categories horizontal `SORT BY` pill row, mobile Admin `Store overview` + bottom `MobileAdminDock`, and desktop Admin `3D Garment Studio` + collapsed `Classic Medusa tools` via Playwright screenshots.


### Photorealistic 360° Fit Preview Replacement & Verification (2026-12-10)

- **Packages & Code Removed**: Removed `three`, `@types/three`, procedural WebGL mesh generator (`apps/storefront/src/lib/3d/mannequin-scene.ts`), and `apps/storefront/src/modules/products/components/mannequin-3d/`.
- **Image Generation Pipeline & Assets**:
  - Generated 4×2 8-angle (`0°`–`315°` every `45°`) studio turntable sheets and sliced them via `scripts/fit-preview-slice.mjs` (`sharp`, `540×675` WebP) into `/assets/fit-preview/{productId}/{color}/{skinTone}/frame_{0..7}.webp` for:
    - `prod_01M8F5A6T6FBKB8Q485GBXK3B5` (`cloud-wireless-tshirt-bra`, `upper_only`, `black`, `warm-brown`)
    - `prod_01M8F5A6SYMTQJCNQRA5W86SZ6` (`seamless-everyday-panties`, `lower_only`, `black`, `warm-brown`)
  - Remaining parallel image-generation batches hit upstream `HTTP 429 RESOURCE_EXHAUSTED` quota limits (`quota resets after ~4h57m`); ungenerated colorways, skin tones, and multi-piece sets automatically fall back to the product/look studio carousels cleanly via `<PhotorealisticFitPreview />` without broken UI, and Admin Studio (`POST /admin/catalog-3d/:id/frames`) can slice and register additional 4×2 contact sheets anytime.
- **Checks & Tests (Post-Final-Edit)**:
  - `pnpm --filter @dtc/backend exec tsc --noEmit` -> exited `0`.
  - `pnpm --filter @dtc/backend exec vitest run` -> `20 passed (20)` test files, `107 passed (107)` tests.
  - `pnpm --filter @dtc/storefront exec tsc --noEmit` -> exited `0`.
  - `pnpm --filter @dtc/storefront exec eslint .` -> exited `0` (`0` errors, `0` warnings).
  - `pnpm --filter @dtc/storefront test` -> `8 passed (8)` tests (`3` suites, including `tests/fit-preview.test.mts`).
  - `pnpm --filter @dtc/storefront build` -> Next.js `16.3.8` (Turbopack) production build succeeded.
  - `E2E_STOREFRONT_URL=http://localhost:18000 NEXT_PUBLIC_MEDUSA_BACKEND_URL=http://192.168.18.9:9002 pnpm exec playwright test tests/e2e/phase6-ux-3d-admin.spec.ts tests/e2e/phase4-lookbook.spec.ts` -> **18 passed (18)** across `mobile` (`390×844`) and `desktop` (`1440×900`), verifying `0` WebGL `<canvas>` elements, `upper_only`/`lower_only`/`full_set` framing, `8`-frame `frame_0..7.webp` turntable scrubbing (`Front` / `Side` / `Back`), clean studio carousel fallback on ungenerated colors/sets, Admin Fit Studio, Staff/Owner landing, and Axe `0` violations.
- **Visual Screenshots Inspected**:
  - Desktop `1440×900` (`cloud-wireless-tshirt-bra` `Side` `90°`, `seamless-everyday-panties` `Back` `180°`, `Try This Look` `Full torso set`, Admin `360° FIT PREVIEW` Studio) and Mobile `390×844` (`cloud-wireless-tshirt-bra` PDP).

## 2026-12-10 (Session Update): Reusable Multi-Size Body Shells, Mobile Sticky Focus Switching & Laptop Hero Framing
- **Reusable Body Shells & Masks (`scripts/build-reusable-fit-shells.mjs`)**:
  - Generated real-human studio body shells across 3 framing categories (`full_set`, `upper_only`, `lower_only`) × 3 anatomical size proportions (`petite`, `regular`, `curvy`) × 8 turntable angles (`0°..315°`) in `apps/storefront/public/assets/fit-preview/shells/{category}/{size}/`, paired with anti-aliased skin and garment masks (`skin_mask_{0..7}.png`, `upper_mask_{0..7}.png`, `lower_mask_{0..7}.png`).
  - Built client-side 2D photo compositing (`apps/storefront/src/lib/3d/shell-compositor.ts`) preserving photographic lighting/folds and rendering custom swatches, fabric textures (`seamless_matte`, `satin_sheen`, `floral_lace`, `cotton_rib`, `flannel_tartan`), mix-and-match sets, and future Admin collections automatically across all 8 angles.
- **Storefront Checks (`pnpm --filter @dtc/storefront ...`)**:
  - `tsc --noEmit`: 0 errors.
  - `eslint src`: 0 errors, 0 warnings.
  - `node --experimental-strip-types --test apps/storefront/tests/fit-preview.test.mts`: 4/4 tests passed (including Band/Size → `petite`/`regular`/`curvy` & reusable shell path resolution).
  - `next build`: clean production build (`18/18` static pages compiled).
- **Backend Checks (`pnpm --filter @dtc/backend ...`)**:
  - `tsc --noEmit`: 0 errors.
  - `vitest run`: 20 test files, 107/107 tests passed.
- **Playwright E2E (`E2E_STOREFRONT_URL=http://localhost:18000 pnpm exec playwright test tests/e2e/phase6-ux-3d-admin.spec.ts tests/e2e/phase4-lookbook.spec.ts --reporter=list`)**:
  - 18/18 tests passed across mobile (`390×844`) and desktop (`1440×900`): mobile sticky `86px`-offset preview bar (`full_set` → `upper_only` → `lower_only` → `full_set` dynamic switching), live `petite`/`regular`/`curvy` proportion switching from Band/Size options, Axe accessibility compliance, Admin `"360° Fit Studio"` config persistence, and laptop hero viewport containment.

## 2026-12-11: Unbroken Human 360° Fit Silhouettes, Strict No-Duplicate-Flat-Lay, Burgundy Match & Single-Scroll Modal Verification
- **Mask & Asset Extraction (`scripts/build-fit-preview-assets.mjs`)**:
  - `node scripts/build-fit-preview-assets.mjs` -> exited `0`: built `silhouettes/seamless_set/{xs-s,m,l-xl,xxl}`, `silhouettes/boyshort/{xs-s,m,l-xl,xxl}`, `variants/christmas-tartan-pajamas/crimson-tartan/{xs-s,m,l-xl,xxl}` (all 8 angles each), plus `manifest.json` and `fit-preview-manifest.generated.ts`.
  - Visually inspected v4 check PNGs via `read_file`: verified zero right-hip/strap/arm-gap bleed on `seamless_m_0_black.png`, `seamless_m_0_caramel_black.png`, `seamless_m_90_black.png`, `seamless_m_180_black.png`, `seamless_m_270_black.png`, `boyshort_m_0_ivory.png`, `boyshort_m_180_black.png`, `tartan_m_0.png`, and `tartan_m_180.png`, with natural 3D dark charcoal-black shading.
- **Single-Piece Thumbnail Fix (`sexy-lace-bikini-panties`)**:
  - Updated `apps/backend/src/data/luxe-catalog.ts` (`lace-bikini-panties.jpeg`) and live Medusa DB product via `POST /admin/products/:id`; confirmed `http://192.168.18.9:9002/static/lace-bikini-panties.jpeg` serves `HTTP/1.1 200 OK`.
- **Backend Checks (`pnpm --filter @dtc/backend`)**:
  - `pnpm --filter @dtc/backend exec tsc --noEmit` -> exited `0`.
  - `pnpm --filter @dtc/backend exec vitest run` -> `20 passed (20)` test files, `108 passed (108)` tests (including `tests/luxe-garment-3d.test.ts` 4/4).
- **Storefront Checks (`pnpm --filter @dtc/storefront`, after final edit to `src/app/[countryCode]/(main)/page.tsx`)**:
  - `pnpm --filter @dtc/storefront exec tsc --noEmit` -> exited `0`.
  - `pnpm --filter @dtc/storefront exec eslint src` -> exited `0`.
  - `node --experimental-strip-types --test apps/storefront/tests/fit-preview.test.mts` -> `4 passed (4)` tests (`0` failures).
  - `pnpm --filter @dtc/storefront build` -> Next.js `16.3.8` (Turbopack) production build succeeded (`18/18` static pages).
- **Playwright E2E (Post-Final-Build & Restart on `:9002` + `:18000`)**:
  - `E2E_STOREFRONT_URL=http://localhost:18000 pnpm exec playwright test tests/e2e/phase6-ux-3d-admin.spec.ts tests/e2e/phase4-lookbook.spec.ts --reporter=list` -> **18 passed (18)** across `mobile` (`390×844`) and `desktop` (`1440×900`) (including `Look 03 data-fit-mode: turntable`, `QuickAddSheet` single scroll + hidden non-360° preview, `Scalloped Sexy Lace Bikini Panties` single-piece thumbnail, mobile sticky Lookbook ordering, and Axe 0 violations).
- **Visual Screenshot Audit (`read_file`)**:
  - Inspected `desktop_1280_hero.png`, `mobile_hero.png`, `mobile_lookbook_sticky.png`, `seamless_black_0deg.png`, `seamless_black_90deg.png`, `seamless_black_180deg.png`, `look02_burgundy.png`, `look03_tartan_360.png`, `store_lace_bikini_card.png`, `mobile_thongs_drawer.png`, `mobile_boyshorts_360_drawer.png`, and `mobile_satin_pajamas_drawer.png`.
- **Image Generation Quota Note (Transparent Block)**:
  - Upstream `generate_image` hit `HTTP 429 RESOURCE_EXHAUSTED` (4h59m reset) before generating bespoke 360° sheets for `thong`, `lace_set` 360°, and satin `pajama_set` 360°; per strict no-faking rule, those SKUs hide `"360° Fit Preview"` / `"STUDIO LOOK"` flat-lay boxes completely rather than substituting mismatched shells.

## 2026-12-12: Global Audit, Shared Variant Controller, `0°` Start Angle & Mask Polish Verification
- **Mask Smoothing Build & Sprite Inspection**:
  - `node scripts/build-fit-preview-assets.mjs` -> exited `0`; visually inspected `seamless_m_180_black.png`, `seamless_m_0_black.png`, and `boyshort_m_180_black.png` (smooth anti-aliased waistband, zero pixel stair-stepping or bleed).
- **Backend & Storefront Unit / Type / Build Checks**:
  - `pnpm --filter @dtc/backend exec tsc --noEmit && pnpm --filter @dtc/backend exec vitest run` -> exited `0` (`20 passed (20)` files, `108 passed (108)` tests).
  - `pnpm --filter @dtc/storefront exec tsc --noEmit && pnpm --filter @dtc/storefront exec eslint src && node --experimental-strip-types --test apps/storefront/tests/fit-preview.test.mts apps/storefront/tests/variant-selection.test.mts && pnpm --filter @dtc/storefront build` -> exited `0` (`0` TS/ESLint errors, `6 passed (6)` unit tests across `fit-preview.test.mts` and `variant-selection.test.mts`, `18/18` static pages built).
- **Playwright E2E (`phase6-ux-3d-admin.spec.ts` & `phase4-lookbook.spec.ts`)**:
  - `E2E_STOREFRONT_URL=http://localhost:18000 pnpm exec playwright test tests/e2e/phase6-ux-3d-admin.spec.ts tests/e2e/phase4-lookbook.spec.ts --reporter=list` -> exited `0`, **18 passed (18)** across `mobile` (`390×844`) and `desktop` (`1440×900`) (verified `lounge-boxer-shorts` `Ivory` pre-selected, `0°` Front default, `Color` before `Size`, `XL` -> `data-body-size="l-xl"`, enabled `Add to bag` CTA, and `"Ivory · XL"` summary).
- **Final Screenshot Verification (`read_file`)**:
  - Inspected `mobile_boxers_pdp_xl.png`, `desktop_boxers_pdp_xl.png`, `mobile_quickadd_autocolor.png`, and `seamless_180_smooth.png`: confirmed `Ivory` active swatch ring, `XL` active ring, `L/XL` body shell, `"Add to bag · KES 1,250.00"` enabled CTA, `"Ivory · XL"` mobile sticky summary, `Black` active swatch & `0°` Front start in mobile QuickAdd, and smooth `180°` Back waistband on Seamless Panties.
- **Image Generation Quota Block (Transparent)**:
  - Single probe of `image-generator` returned `HTTP 429 RESOURCE_EXHAUSTED` (quota resets after `1h34m13s` from ~23:59+03:00 on 2026-12-11). Missing bespoke flat-lays and missing 360° silhouettes (`thong`, `lace_set`, `lace_bralette`, satin `pajama_set`, `boob_tape`, `g_string`) remain queued for regeneration once quota clears, with strict no-duplicate-flat-lay fallback preserved.

## 2026-12-12: `pajama_set` 360° Silhouette & `lounge-boxer-shorts` Packshot Verification
- **Asset Build & Check Renders (`node scripts/build-fit-preview-assets.mjs`)**:
  - Exited `0`: rebuilt `silhouettes/{seamless_set,boyshort,pajama_set}` and `variants/christmas-tartan-pajamas/crimson-tartan` plus unified `manifest.json` and `fit-preview-manifest.generated.ts`.
  - Visually inspected `pajama_m_0_champagne.png`, `pajama_m_90_champagne.png`, `pajama_m_180_champagne.png`, and `pajama_m_0_black.png` via `read_file`: confirmed zero chin clipping, clean sleeves/collar/shorts cuffs, and luminous silk satin shading.
- **Medusa Catalog & Live Product Image (`lounge-boxer-shorts`)**:
  - Verified `HTTP/1.1 200 OK` on `http://localhost:9002/static/boxer-shorts-packshot.jpeg` and updated live product `prod_01M8F5A6SYS6XNH0H9GW1Y9BC6` via Admin API.
- **Backend & Storefront Unit / Lint / Build Checks (`task-3848`)**:
  - `pnpm --filter @dtc/backend exec tsc --noEmit && pnpm --filter @dtc/backend exec vitest run` -> exited `0` (`20 passed (20)` files, `108 passed (108)` tests).
  - `pnpm --filter @dtc/storefront exec tsc --noEmit && pnpm --filter @dtc/storefront exec eslint src && node --experimental-strip-types --test apps/storefront/tests/fit-preview.test.mts apps/storefront/tests/variant-selection.test.mts && pnpm --filter @dtc/storefront build` -> exited `0` (`0` TS/ESLint errors, `6 passed (6)` unit tests, Next.js `16.3.8` built `18/18` static pages).
- **Playwright E2E Suite (`task-3876`)**:
  - `E2E_STOREFRONT_URL=http://localhost:18000 pnpm exec playwright test tests/e2e/phase6-ux-3d-admin.spec.ts tests/e2e/phase4-lookbook.spec.ts --reporter=list` -> exited `0`, **18 passed (18)** in `2.1m` (verified `lounge-boxer-shorts` `boxer-shorts-packshot.jpeg`, `champagne-satin-pajamas` `data-silhouette="pajama_set"` + `data-fit-mode="turntable"` + `data-angle-deg="0"`, and non-360° strict ban on `seamless-thongs` & `period-care-comfort-box`).
- **Live Screenshots Inspected (`read_file`)**:
  - Confirmed `desktop_satin_pajamas_champagne_0.png`, `desktop_satin_pajamas_black_180.png`, and `desktop_boxer_shorts_packshot.png` render cleanly at `1440×900`.
- **Quota Block (Transparent)**:
  - Upstream `image-generator` calls for `thong`, `lace_set`, `g_string`, and `boob_tape` hit `HTTP 429 RESOURCE_EXHAUSTED` with a `4h52m37s–4h53m23s` reset window (~11:07+03:00 on 2026-12-12).

## 2026-12-12: Lookbook Per-Piece Thumbnails & External Asset Drop-In Inbox Verification
- **Storefront Checks (`task-3933`)**:
  - `pnpm --filter @dtc/storefront exec tsc --noEmit && pnpm --filter @dtc/storefront exec eslint src && node --experimental-strip-types --test apps/storefront/tests/fit-preview.test.mts apps/storefront/tests/variant-selection.test.mts && pnpm --filter @dtc/storefront build` -> exited `0` (`0` errors, `6 passed (6)` unit tests, `18/18` static pages built).
- **Playwright E2E Suite (`task-3942`)**:
  - `E2E_STOREFRONT_URL=http://localhost:18000 pnpm exec playwright test tests/e2e/phase6-ux-3d-admin.spec.ts tests/e2e/phase4-lookbook.spec.ts --reporter=list` -> exited `0`, **18 passed (18)** in `2.2m`.
- **Live Visual Inspection (`read_file`)**:
  - Inspected `desktop_look02_piece_thumbs.png` (`1440×900`): `1 Bralette` displays its own bralette thumbnail and `2 Bikini` displays `lace-bikini-panties.jpeg` while Look 02 displays the color-matched Burgundy studio look.

## 2026-12-12: Full Inbox Processing — 13/13 Wearable 360° & 15/15 Unique Packshots Verified
- **360° Asset & Manifest Build (`task-4028`)**:
  - `node scripts/build-fit-preview-assets.mjs` -> exited `0`; unified `manifest.json` now contains all 7 neutral silhouette families (`boob_tape`, `boyshort`, `g_string`, `lace_set`, `pajama_set`, `seamless_set`, `thong`) + bespoke variant `christmas-tartan-pajamas/crimson-tartan`.
- **Live Catalog Image Check (`GET /store/products?limit=50`)**:
  - Verified all `15` products in live Medusa DB now serve unique, silhouette-accurate static URLs (`HTTP/1.1 200 OK` on every uploaded JPEG).
- **Backend & Storefront Unit / Lint / Build Checks (`task-4028`)**:
  - `pnpm --filter @dtc/backend exec tsc --noEmit && pnpm --filter @dtc/backend exec vitest run` -> exited `0` (`20 passed (20)` files, `108 passed (108)` tests).
  - `pnpm --filter @dtc/storefront exec tsc --noEmit && pnpm --filter @dtc/storefront exec eslint src && node --experimental-strip-types --test apps/storefront/tests/fit-preview.test.mts apps/storefront/tests/variant-selection.test.mts && pnpm --filter @dtc/storefront build` -> exited `0` (`0` errors, `6 passed (6)` unit tests, `18/18` static pages built).
- **Playwright E2E Suite (`task-4038`)**:
  - `E2E_STOREFRONT_URL=http://localhost:18000 pnpm exec playwright test tests/e2e/phase6-ux-3d-admin.spec.ts tests/e2e/phase4-lookbook.spec.ts --reporter=list` -> exited `0`, **18 passed (18)** in `3.2m` (verified `seamless-thongs`, `delicate-lace-gstring`, `lift-boob-tape-kit`, `scalloped-lace-bralette`, `sexy-lace-bikini-panties`, `ribbed-modal-boy-shorts`, `champagne-satin-pajamas`, `christmas-tartan-pajamas`, Look 01/02/03, QuickAdd 360° thong drawer, and hidden 360° on non-wearables).
- **Visual Inspection of 6 Live Screenshots (`read_file`)**:
  - Confirmed `desktop_look02_lace_360.png`, `desktop_thongs_180_black.png`, `desktop_gstring_180_burgundy.png`, `desktop_boob_tape_0_caramel.png`, `desktop_bralette_packshot_360.png`, and `mobile_thongs_quickadd_360.png` render cleanly.

## 2026-12-12: Sheer Lace Thread-Density Alpha Verification
- **Mask Update (`scripts/build-fit-preview-assets.mjs`)**:
  - Added `sheerLace` thread-density extraction for `lace_set` and `g_string`, scaling garment opacity by warm skin bleed-through (`skinThrough`) while preserving `skinFeathered` underneath so warm human skin shows naturally through sheer floral lace mesh across all 4 skin tones.
  - Verified live via `pnpm --filter @dtc/storefront build` (`task-4093`, exit `0`), `E2E_STOREFRONT_URL=http://localhost:18000 pnpm exec playwright test tests/e2e/phase6-ux-3d-admin.spec.ts --reporter=list` (`task-4101`, **6 passed (6)**), and `read_file` inspection of `desktop_look02_lace_360.png`, `desktop_bralette_packshot_360.png`, and `desktop_gstring_180_burgundy.png`.

## 2026-12-12: Loose `boxer_short` & Long-Sleeve `pajama_set` 1:1 Silhouette Parity Verification
- **Asset & Manifest Build (`task-4158`)**:
  - `node scripts/build-fit-preview-assets.mjs` -> exited `0`; unified `manifest.json` now holds all 8 silhouette families (`boob_tape`, `boxer_short`, `boyshort`, `g_string`, `lace_set`, `pajama_set`, `seamless_set`, `thong`) + bespoke variant `christmas-tartan-pajamas/crimson-tartan`.
- **Storefront Checks (`task-4169`)**:
  - `pnpm --filter @dtc/storefront exec tsc --noEmit && pnpm --filter @dtc/storefront exec eslint src && node --experimental-strip-types --test apps/storefront/tests/fit-preview.test.mts apps/storefront/tests/variant-selection.test.mts && pnpm --filter @dtc/storefront build` -> exited `0` (`0` errors, `6 passed (6)` unit tests, Next.js `16.3.8` built `18/18` static pages).
- **Playwright E2E Suite (`task-4178` on `:18000`)**:
  - `E2E_STOREFRONT_URL=http://localhost:18000 pnpm exec playwright test tests/e2e/phase6-ux-3d-admin.spec.ts tests/e2e/phase4-lookbook.spec.ts --reporter=list` -> exited `0`, **18 passed (18)** in `2.6m`.
- **Live Visual Inspection (`read_file`)**:
  - Confirmed `desktop_boxer_shorts_ivory_0.png`, `desktop_boxer_shorts_black_180.png`, `desktop_satin_pajamas_long_champagne_0.png`, and `desktop_satin_pajamas_long_black_180.png` match their packshots 1:1 across colors and rotation angles.

## 2026-12-12: Phone / LAN (`http://192.168.18.9:18000`) Cookie & CORS Fix Verification
- **Storefront Typecheck, ESLint & Unit Tests (`task-4237`)**:
  - `pnpm --filter @dtc/storefront exec tsc --noEmit && pnpm --filter @dtc/storefront exec eslint src && node --experimental-strip-types --test apps/storefront/tests/fit-preview.test.mts apps/storefront/tests/variant-selection.test.mts apps/storefront/tests/cookie-security.test.mts` -> exited `0` (`0` errors, **12 passed (12)** across `cookie-security.test.mts`, `fit-preview.test.mts`, and `variant-selection.test.mts`).
- **Backend LAN CORS Preflight**:
  - `curl -sI -X OPTIONS http://192.168.18.9:9002/store/products -H "Origin: http://192.168.18.9:18000" -H "Access-Control-Request-Method: GET"` -> `HTTP/1.1 204 No Content` with `Access-Control-Allow-Origin: http://192.168.18.9:18000` and `Access-Control-Allow-Credentials: true`.
- **Storefront Production Build (`task-4244`)**:
  - `pnpm --filter @dtc/storefront build` -> exited `0` (`Next.js 16.3.8`, `18/18` static pages built).
- **Mobile (`390×844`) Real HTTP LAN E2E (`task-4288`)**:
  - Custom mobile Playwright run against `http://192.168.18.9:18000` (`verify_lan_phone.mjs`) -> exited `0`: consent `POST http://192.168.18.9:9002/store/consent` returned `201`, `/ke/store` -> `/ke/products/seamless-everyday-panties` add-to-bag stored `_medusa_cart_id` with `secure: false`, `/ke/cart` retained item and KES subtotal across reload, `0` console errors, `0` failed requests.
  - `E2E_STOREFRONT_URL=http://192.168.18.9:18000 pnpm exec playwright test tests/e2e/phase4-lookbook.spec.ts --project=mobile --reporter=list` -> exited `0`, **6 passed (26.7s)**.

## 2026-12-12: Checkout Delivery Pricing & Error Sanitization Verification
- **Backend Typecheck & Vitest (`task-4360`)**:
  - `pnpm --filter @dtc/backend exec tsc --noEmit && pnpm --filter @dtc/backend exec vitest run` -> exited `0`, **20 passed (20)** test files, **110 passed (110)** tests (including all 3 tests in `tests/luxe-manual-fulfillment.test.ts` using a strict Awilix cradle proxy).
- **Storefront Typecheck, ESLint & Unit Tests (`task-4361`)**:
  - `pnpm --filter @dtc/storefront exec tsc --noEmit && pnpm --filter @dtc/storefront exec eslint src && node --experimental-strip-types --test apps/storefront/tests/fit-preview.test.mts apps/storefront/tests/variant-selection.test.mts apps/storefront/tests/cookie-security.test.mts apps/storefront/tests/checkout-error.test.mts` -> exited `0` (`0` errors, **17 passed (17)** unit tests including `checkout-error.test.mts`).
- **Storefront Production Build (`task-4374`)**:
  - `pnpm --filter @dtc/storefront build` -> exited `0` (`Next.js 16.3.8`, `18/18` static pages built).
- **Mobile (`390×844`) Real HTTP LAN Checkout E2E (`task-4390`)**:
  - `node .../verify_lan_checkout.mjs` against `http://192.168.18.9:18000` -> exited `0`: added `seamless-everyday-panties` (`XS`), submitted Greater Nairobi (`Kasarani`) shipping address, verified live calculated prices `Greater Nairobi Doorstep Rider` (`KES 450.00`) and `Pick-Up Mtaani (Metro Agent)` (`KES 250.00`), `0` HTTP `5xx` responses, `0` page errors, `0` `Minified React error` strings, and transitioned cleanly to `?step=payment`.

## 2026-12-12: M-Pesa Daraja & Paystack Card Checkout Verification (`localhost` + LAN)
- **Backend Typecheck & Vitest (`task-4448`)**:
  - `pnpm --filter @dtc/backend exec tsc --noEmit && pnpm --filter @dtc/backend exec vitest run` -> exited `0`, **20 passed (20)** test files, **111 passed (111)** tests (including all 13 tests in `tests/luxe-daraja.test.ts`).
- **Storefront Typecheck, ESLint & Unit Tests (`task-4449`)**:
  - `pnpm --filter @dtc/storefront exec tsc --noEmit && pnpm --filter @dtc/storefront exec eslint src && node --experimental-strip-types --test apps/storefront/tests/fit-preview.test.mts apps/storefront/tests/variant-selection.test.mts apps/storefront/tests/cookie-security.test.mts apps/storefront/tests/checkout-error.test.mts` -> exited `0` (`0` errors, **21 passed (21)** unit tests including `resolveCheckoutCallbackOrigin` cases).
- **Storefront Production Build (`task-4462`)**:
  - `pnpm --filter @dtc/storefront build` -> exited `0` (`Next.js 16.3.8`, `18/18` static pages built).
- **Live End-to-End Checkout Payment Verification (`task-4473`)**:
  - `node .../verify_payments.mjs` against running `:9002` + `:18000` -> exited `0`:
    1. Desktop (`1440×900`) `http://localhost:18000`: Paystack card initiated cleanly and transitioned to `?step=review` (`Continue to secure payment` visible, `0` error messages).
    2. Mobile (`390×844`) `http://192.168.18.9:18000`: M-Pesa (`+254708374149` sandbox test MSISDN) initiated STK Push and transitioned to `?step=review` (`0` HTTP `5xx`, `0` error messages).
    3. Mobile (`390×844`) `http://192.168.18.9:18000`: editing payment to Paystack card transitioned to `?step=review` cleanly (`Continue to secure payment` visible, `0` errors).
## 2026-12-12: Medusa complete-cart validation hook startup fix

- Medusa documents that a workflow hook can have only one handler, so the Paystack amount and currency checks and the M-Pesa confirmation check now run through one `completeCartWorkflow.hooks.validate` handler. The M-Pesa validation helper remains exported for its existing tests.
- `pnpm --filter @dtc/backend exec tsc --noEmit` -> exited `0`.
- `pnpm --filter @dtc/storefront build` -> exited `0`; Next.js `16.3.8` generated all `18/18` static pages and listed `/sitemap.xml` as dynamic.
- `curl --connect-timeout 3 -sS -i http://192.168.18.9:9002/health` -> `HTTP/1.1 200 OK`, body `OK`.
- Medusa official workflow hook guidance: https://docs.medusajs.com/learn/fundamentals/workflows/workflow-hooks

## 2026-12-13: M-Pesa Review-Step Polling & Server Completion Guard Verification
- **Backend Typecheck & Vitest (`task-4568`)**:
  - `pnpm --filter @dtc/backend exec tsc --noEmit && pnpm --filter @dtc/backend exec vitest run` -> exited `0`, **21 passed (21)** test files, **121 passed (121)** tests (including all 16 tests in `tests/luxe-daraja.test.ts` and all 7 tests in `tests/luxe-daraja-status-route.test.ts` verifying `500.001.1001` pending handling, OAuth token reuse, route PII hygiene, and `completeCartWorkflow` guard).
- **Storefront Typecheck, ESLint & Unit Tests (`task-4569`)**:
  - `pnpm --filter @dtc/storefront exec tsc --noEmit && pnpm --filter @dtc/storefront exec eslint src && node --experimental-strip-types --test apps/storefront/tests/fit-preview.test.mts apps/storefront/tests/variant-selection.test.mts apps/storefront/tests/cookie-security.test.mts apps/storefront/tests/checkout-error.test.mts` -> exited `0` (`0` errors, **21 passed (21)** unit tests).
- **Storefront Production Build (`task-4583`)**:
  - `pnpm --filter @dtc/storefront build` -> exited `0` (`Next.js 16.3.8`, `18/18` static pages built with backend running on `:9002`).
- **Live Mobile (`390×844`) M-Pesa Review & Server Guard E2E (`task-4620` & curl guard check)**:
  - `node .../verify_mpesa_review.mjs` on `http://192.168.18.9:18000` with sandbox test MSISDN `+254708374149` -> exited `0`: verified masked phone `07•• ••• 149`, `"Waiting for M-Pesa confirmation…"`, enabled `"I've paid — check now"`, `"Approve the prompt on your phone"`, zero `"Select a payment method"`, `2+` auto-poll `HTTP 200` responses on `GET /store/carts/cart_01M9QG29FWG85NMK30DWQZQHDN/mpesa-status` (zero `403`/`5xx`), and manual check pending message.
  - `POST http://192.168.18.9:9002/store/carts/cart_01M9QG29FWG85NMK30DWQZQHDN/complete` -> `HTTP 400` `{"type":"not_allowed","message":"Approve the M-Pesa prompt on your phone before placing the order."}`.
- **Paystack + M-Pesa Regression Check (`task-4632`)**:
  - `node .../verify_payments.mjs` -> exited `0`: Paystack card on `http://localhost:18000` (`1440×900`) and `http://192.168.18.9:18000` (`390×844`) plus M-Pesa on `http://192.168.18.9:18000` (`390×844`) all transitioned cleanly to `?step=review` (`ALL PAYMENT VERIFICATIONS PASSED!`).

## 2026-12-13: Checkout UI/UX Redesign Verification (`390×844` & `1440×900`)
- **Storefront Typecheck, ESLint, Unit Tests & Production Build (`task-4771`)**:
  - `pnpm --filter @dtc/storefront exec tsc --noEmit && pnpm --filter @dtc/storefront exec eslint src && node --experimental-strip-types --test apps/storefront/tests/fit-preview.test.mts apps/storefront/tests/variant-selection.test.mts apps/storefront/tests/cookie-security.test.mts apps/storefront/tests/checkout-error.test.mts && pnpm --filter @dtc/storefront build` -> exited `0` (`0` errors, **21 passed (21)** unit tests, `Next.js 16.3.8`, `18/18` static pages built).
- **Playwright Mobile (`390×844` on `http://192.168.18.9:18000`) & Desktop (`1440×900` on `http://localhost:18000`) Verification (`task-4777`)**:
  - `node .../verify_checkout_uiux.mjs` -> exited `0` (`ALL CHECKOUT UIUX VERIFICATIONS PASSED!`): verified mobile `Order summary` expand/collapse toggle, zero horizontal overflow across all checkout steps, live shipping calculation, M-Pesa mobile flow to Review, Paystack desktop flow to Review, and zero HTTP `5xx` responses.
  - Visually inspected refreshed `checkout_mobile_address.png`, `checkout_desktop_delivery.png`, and `checkout_desktop_review.png` via `read_file`: confirmed untruncated step pills (`1 Address`, `2 Delivery`, `3 Payment`, `4 Review`), clean city formatting (`Kasarani`), `"Secure card checkout opens next"`, and crisp card hierarchy on warm `#F7F5F2` canvas.

## 2026-12-13: TrustStrip & Footer Visual & Layout Verification (`390×844` & `1440×900`)
- **Storefront Typecheck, ESLint & Production Build (`task-4813`)**:
  - `pnpm --filter @dtc/storefront exec tsc --noEmit && pnpm --filter @dtc/storefront exec eslint src && pnpm --filter @dtc/storefront build` -> exited `0` (`0` errors, `18/18` static pages built).
- **Playwright Seam, Overflow & Dock Clearance Verification (`task-4821` + screenshot pass)**:
  - `node .../verify_trust_footer.mjs` against `http://192.168.18.9:18000/ke` (`390×844`) and `http://localhost:18000/ke` (`1440×900`) -> exited `0` (`ALL TRUST STRIP & FOOTER VERIFICATIONS PASSED!`):
    - Mobile (`390×844`): `scrollWidth: 390`, `innerWidth: 390`, `gapPx: 0`, `open-cookie-preferences` clickable above dock.
    - Desktop (`1440×900`): `scrollWidth: 1440`, `innerWidth: 1440`, `gapPx: 0`.
  - Visually inspected `trust_footer_mobile_seam.png`, `trust_footer_mobile.png`, and `trust_footer_desktop.png` via `read_file`.

## 2026-12-13: Brand Logo, Top Bar & Info Pages Verification (`390×844` & `1440×900`)
- **Storefront Typecheck, ESLint & Production Build (`task-4932`)**:
  - `pnpm --filter @dtc/storefront exec tsc --noEmit && pnpm --filter @dtc/storefront exec eslint src && pnpm --filter @dtc/storefront build` -> exited `0` (`0` errors, `1` pre-existing-pattern `no-img-element` warning on `brand-logo/index.tsx`, `19/19` static pages including `/icon.png`, `/[countryCode]/contact`, `/[countryCode]/privacy`, `/[countryCode]/terms`).
- **Playwright Brand, Navigation & Page Checks (`task-4968`)**:
  - `node .../scratch/verify_brand_nav_pages.mjs` against `http://localhost:18000/ke` (`1440×900`) and `http://192.168.18.9:18000/ke` (`390×844`) -> exited `0` (`VERIFICATION_OK`):
    - Desktop Nav (`logo-horizontal-light.png` `948×138`, rendered `172×25`), Mobile Nav (`logo-horizontal-light.png` rendered `124×18`), Footer (`logo-stacked-light.png` `667×357`), SideMenu (`logo-horizontal-light.png` + `Shipping`/`Returns`/`Contact` quick links), Checkout Header (`logo-horizontal-dark.png` `948×138`), and `not-found` (`logo-stacked-dark.png` `667×357`).
    - All 5 info pages (`/ke/shipping`, `/ke/returns`, `/ke/privacy`, `/ke/terms`, `/ke/contact`) returned HTTP `200` on desktop & mobile with zero `"have not been published yet"` placeholder text, zero horizontal overflow, and active `open-cookie-preferences` button on `/ke/privacy`.
  - Visually inspected `nav_brand_desktop.png`, `nav_brand_mobile.png`, `page_shipping_desktop.png`, `page_contact_mobile.png`, `footer_brand_desktop.png`, and `checkout_brand_desktop.png` via `read_file`.

## 2026-12-13: Contact Dummy Details, OAuth & Account Overhaul Verification (`390×844` & `1440×900`)
- **Storefront Typecheck, ESLint & Production Build (`task-5103`)**:
  - `pnpm --filter @dtc/storefront exec tsc --noEmit && pnpm --filter @dtc/storefront exec eslint src && pnpm --filter @dtc/storefront build` -> exited `0` (`0` errors, `19/19` static routes + dynamic `/[countryCode]/account/oauth/callback/[provider]` route built).
- **Playwright Account & Contact Verification (`task-5110`)**:
  - `node .../scratch/verify_account_contact.mjs` against `http://localhost:18000/ke` (`1440×900`) and `http://192.168.18.9:18000/ke` (`390×844`) -> exited `0` (`ACCOUNT_AND_CONTACT_VERIFICATION_OK`):
    - Verified `/ke/contact` dummy email, phone, and Nairobi dispatch location render with `0px` horizontal overflow.
    - Verified logged-out `/ke/account` displays Sign in / Create account switcher, Google & Apple OAuth buttons (gracefully showing inline configuration notice when OAuth env credentials are not yet set), and email/password form.
    - Registered fresh test customer (`luxe-acct-1797186499284@example.test`), verified Overview (`Hello Amina`, `75%` profile completion, visible on both desktop & mobile), edited Phone in Profile (`Phone updated successfully`), opened `AddAddress` modal on mobile (`390×844` save button cleanly inside viewport), saved Kenya address, verified Orders empty state, and verified Log out.
  - Visually inspected `contact_desktop.png`, `account_login_desktop.png`, `account_overview_desktop.png`, `account_profile_desktop.png`, `account_addresses_modal_mobile.png`, and `account_addresses_mobile.png` via `read_file`.

## 2026-12-13: Track Order Map, Search, WhatsApp Concierge & Admin Alerts Verification (`390×844` & `1440×900`)
- **Backend Typecheck & Storefront Typecheck/ESLint/Build (`task-5240` + `task-5307`)**:
  - `pnpm --filter @dtc/backend exec tsc --noEmit`, `pnpm --filter @dtc/storefront exec tsc --noEmit`, `pnpm --filter @dtc/storefront exec eslint src` (`0` errors), and `pnpm --filter @dtc/storefront build` all exited `0`.
- **Playwright Verification (`task-5267` & `verify_tracking_map.mjs`)**:
  - `node .../scratch/verify_track_search_whatsapp.mjs` (`TRACK_SEARCH_WHATSAPP_VERIFICATION_OK`):
    - Verified `GET /admin/whatsapp-alerts`, `POST /admin/whatsapp-alerts/test`, and Medusa Admin `/app/whatsapp-alerts` page rendering (`Test operational alert`, `Sandbox log mode` badge, toggles, and next-action link `/shipments`).
    - Verified Desktop (`1440×900`) & Mobile LAN (`390×844` on `192.168.18.9:18000`) Search (`Showing 4 pieces` for `Seamless`, `price_asc` sort, live category facets, `0px` mobile overflow) and Floating WhatsApp concierge (`fabBox` cleanly positioned above `MobileDock`, context-aware `wa.me` href).
  - `node .../scratch/verify_tracking_map.mjs` (`TRACKING_MAP_VERIFICATION_OK`, `orderId: order_01M9RDDFWV5M69BX700DARS1Z9`, `mOverflow: 0`):
    - Verified live `OrderTrackingMap` SVG route, `Westlands, Nairobi` destination, `Greater Nairobi Doorstep Rider` courier, interactive stage tabs (`Accepted`, `Packing`, `Dispatched`), ETA pill, and milestone history across desktop & mobile.
  - Visually inspected `search_desktop.png`, `search_mobile.png`, `whatsapp_mobile.png`, `admin_whatsapp_desktop.png`, `order_tracking_desktop.png`, and `order_tracking_mobile.png` via `read_file`.

## 2026-12-13: AI Chat, Virtual Try-On & Developer Security Verification (`390×844` & `1440×900`)
- **Backend Unit Tests, Typecheck & Storefront Lint/Build (`task-5397`, `task-5405`)**:
  - `pnpm --filter @dtc/backend test` -> **22 test files passed (22), 128 tests passed (128)**, including `tests/luxe-ai-security.test.ts` (7/7) and `tests/luxe-payment-email.test.ts` (2/2).
  - `pnpm --filter @dtc/backend exec tsc --noEmit`, `pnpm --filter @dtc/storefront exec tsc --noEmit`, `pnpm --filter @dtc/storefront exec eslint src` (`0` errors), and `pnpm --filter @dtc/storefront build` all exited `0`.
- **Playwright E2E & Security Checks (`task-5411`)**:
  - `node .../scratch/verify_ai_chat.mjs` -> `AI_CHAT_VERIFICATION_OK`:
    - Confirmed `GET /internal/ai-security/audit` returns HTTP `403` both unauthenticated and when called with an authenticated Medusa Admin JWT.
    - Confirmed `/store/ai/chat` blocks prompt injection (`422`) and minor-safety keywords (`422`) before reaching any model.
    - Desktop (`1440×900`) & Mobile (`390×844` on `192.168.18.9:18000`): opened `AI Stylist` drawer cleanly above WhatsApp FAB (`aiFabBox.y + h <= waFabBox.y`), searched `"Show me seamless bras"`, added in-stock variant to real Medusa bag (`1 piece in bag`), completed consent-gated sandbox Try-On PNG upload, saved delivery details inside chat, and generated `/ke/checkout?step=delivery` handoff link.
  - Visually inspected `ai_chat_desktop.png` and `ai_chat_mobile.png` via `read_file`.

## 2026-12-13: Admin Portal 14-Route UX Overhaul & Mobile Verification (`390×844` & `1440×900`)
- **Backend Typecheck & Unit Tests (`task-5565`)**:
  - `pnpm --filter @dtc/backend exec tsc --noEmit && pnpm --filter @dtc/backend test` -> exited `0` (**22 test files passed (22), 128 tests passed (128)**).
- **14-Route Desktop & Mobile Playwright Audit (`task-5570`)**:
  - `node .../scratch/verify_admin_all.mjs` against `http://localhost:9002/app` across all 14 Admin routes (`/app/luxe-dashboard`, `/app/shipments`, `/app/luxe-returns`, `/app/luxe-payments`, `/app/looks`, `/app/content-blocks`, `/app/reviews`, `/app/customer-data-deletion-requests`, `/app/email-previews`, `/app/whatsapp-alerts`, `/app/marketing`, `/app/settings/team-access`, `/app/settings/storefront`, `/app/settings/marketing`) at `1440×900` and `390×844`:
    - `apiErrors: []`, `consoleErrors: []`, `alerts: []` across all 14 routes on both viewports.
    - `docOverflow: 0` and `tablesOverflow: 0` across all 14 routes on both viewports.
    - Verified `sidebarOrder` leads with `"Store overview"` (`rank: 1`), followed by `"Orders & dispatch"`, `"Catalog, looks & 3D"`, `"Banners & sales"`, `"Customer care"`, `"WhatsApp alerts"`, and `"Campaigns & ROAS"`.
    - Verified `quickNavVisible: false` on mobile (`<640px`) and auto-selected first items on `/app/shipments` and `/app/looks`.
  - Visually inspected refreshed screenshots (`audit_admin_luxe-dashboard_desktop.png`, `audit_admin_luxe-dashboard_mobile.png`, `audit_admin_shipments_mobile.png`, `audit_admin_looks_desktop.png`, `audit_admin_whatsapp-alerts_mobile.png`, `audit_admin_marketing_mobile.png`, `audit_admin_settings-team-access_mobile.png`) via `read_file`.
- **Admin UX & 3D Studio Playwright E2E Suite (`task-5577`)**:
  - `pnpm exec playwright test tests/e2e/phase6-ux-3d-admin.spec.ts` -> exited `0` (**6 passed (1.6m)** across desktop & mobile projects, verifying Owner landing on `/app/luxe-dashboard`, collapsed Classic Medusa tools, 3D Garment Studio config persistence, Storefront fixes, and non-owner Staff landing on `/app/shipments`).

## 2026-12-13: AI Stylist Piece 1 Verification (`390×844` & `1440×900`)
- **Storefront Typecheck, ESLint & Build (`task-5643`)**:
  - `pnpm --filter @dtc/storefront exec tsc --noEmit && pnpm --filter @dtc/storefront exec eslint src && pnpm --filter @dtc/storefront build` -> exited `0` (`0` errors, `19/19` static routes + dynamic routes built).
- **Playwright Piece 1 E2E Check (`task-5656`)**:
  - `node .../scratch/verify_ai_chat.mjs` against rebuilt `http://localhost:18000/ke` (`1440×900`) and `http://192.168.18.9:18000/ke` (`390×844`) -> exited `0` (`AI_CHAT_VERIFICATION_OK`):
    - Verified `GET /internal/ai-security/audit` (`403` unauth & admin JWT) and `POST /store/ai/chat` blocks (`422` prompt injection & minor-safety).
    - Verified adding `1 piece in bag`, expanding `ai-bag-tray`, incrementing quantity to `2 pieces in bag` (subtotal synced cleanly to `KES 4,400`), Virtual Try-On PNG upload + consent, pre-checkout order details confirmation (`/ke/checkout?step=delivery`), `Escape` key closing, `sessionStorage` reload persistence, `"New chat"` reset (`ai-chat-reset`), and mobile FAB/security error layout (`aiFabBox` above `waFabBox`).
  - Visually inspected `ai_chat_desktop.png` and `ai_chat_mobile.png` via `read_file`.

## 2026-12-14: AI Stylist Piece 2 Verification (`390×844` & `1440×900`)
- **Backend Typecheck & Unit Tests (`task-5686`)**:
  - `pnpm --filter @dtc/backend exec tsc --noEmit && pnpm --filter @dtc/backend test` -> exited `0` (**23 test files passed (23), 135 tests passed (135)**, including 7/7 tests in `tests/luxe-ai-chat.test.ts`).
- **Storefront Typecheck, ESLint & Build (`task-5687`)**:
  - `pnpm --filter @dtc/storefront exec tsc --noEmit && pnpm --filter @dtc/storefront exec eslint src && pnpm --filter @dtc/storefront build` -> exited `0` (`0` errors).
- **Playwright Piece 2 E2E Check (`task-5702`)**:
  - `node .../scratch/verify_ai_chat.mjs` against restarted `:9002` & `:18000` -> exited `0` (`AI_CHAT_VERIFICATION_OK`):
    - Verified multi-item request (`"I want 1 black seamless bra and 2 cocoa seamless panties"`) renders multiple matched cards with per-item preferences and adds all 3 pieces via `ai-add-all-to-bag` (`3 pieces in bag`).
    - Verified `"Need discreet parcel info"` FAQ reply, security filter blocks (`403` audit / `422` injection & minor-safety), expandable bag tray quantity sync, Try-On upload + consent, pre-checkout handoff, `Escape` close, `sessionStorage` persistence, and `"New chat"` reset across desktop (`1440×900`) and mobile (`390×844`).

## 2026-12-14: AI Stylist Piece 3 Verification (`390×844` & `1440×900`)
- **Backend Typecheck & Unit Tests (`task-5734`)**:
  - `pnpm --filter @dtc/backend exec tsc --noEmit && pnpm --filter @dtc/backend test` -> exited `0` (**24 test files passed (24), 139 tests passed (139)**, including 4/4 tests in `tests/luxe-ai-tryon.test.ts`).
- **Storefront Typecheck, ESLint & Build (`task-5735`)**:
  - `pnpm --filter @dtc/storefront exec tsc --noEmit && pnpm --filter @dtc/storefront exec eslint src && pnpm --filter @dtc/storefront build` -> exited `0` (`0` errors).
- **Playwright Piece 3 E2E Check (`task-5749`)**:
  - `node .../scratch/verify_ai_chat.mjs` against `:9002` & rebuilt `:18000` -> exited `0` (`AI_CHAT_VERIFICATION_OK`):
    - Verified `ai-tryon-color-picker` colour switching, `ai-tryon-local-preview` thumbnail rendering, `ai-tryon-clear` photo removal/re-upload, 18+ consent enforcement, `ai-tryon-result` sandbox preview & `0s retention` policy display, plus all Piece 1, Piece 2, and security filter checks.
  - Visually inspected `ai_chat_desktop.png` via `read_file`.

## 2026-12-14: AI Stylist Piece 4 — Permanent Playwright E2E Suite (`390×844` & `1440×900`)
- **Playwright E2E Suite (`task-5776`)**:
  - `pnpm exec playwright test tests/e2e/phase6-ai-stylist.spec.ts` -> exited `0` (**6 passed (55.9s)** across `mobile` (`390×844`) and `desktop` (`1440×900`) projects).
  - Verified all security isolation boundaries, multi-item conversational shopping + one-tap multi-add + live bag tray sync, FAQ answers, Motion drawer `Escape` close + `sessionStorage` reload persistence + reset, Virtual Try-On local preview / colour switcher / clear & re-upload / `0s retention` confirmation, and delivery-details handoff to `/checkout?step=delivery`.

## 2026-12-14: Live Gemini & Developer Security Key Verification
- **Backend Typecheck & Unit Tests (`task-5864`)**:
  - `pnpm --filter @dtc/backend exec tsc --noEmit && pnpm --filter @dtc/backend test` -> exited `0` (**24 test files passed (24), 141 tests passed (141)**, including 6/6 in `tests/luxe-ai-tryon.test.ts`).
- **Live Gemini Model & Endpoint Checks (`task-5878` + model probe)**:
  - `GET /internal/ai-security/audit`: returned `403` unauthenticated and `200` with `x-luxe-dev-security-key` (`LUXE_DEVELOPER_SECURITY_KEY`).
  - `POST /store/ai/chat`: returned `200` with `mode: "live_gemini"` (`gemini-3.5-flash-lite`) returning live catalog matches (`cloud-wireless-tshirt-bra`).
  - Image-output models on Google AI Studio (`gemini-2.5-flash-image`, `gemini-3.1-flash-image`, `gemini-3.1-flash-lite-image`) currently return HTTP `429` (quota/billing limit exceeded), so Virtual Try-On cleanly exercises the `sandbox_preview` fallback after 18+ consent and image security checks.
- **Playwright E2E Suite Against Live Gemini (`task-5878`)**:
  - `pnpm exec playwright test tests/e2e/phase6-ai-stylist.spec.ts` -> exited `0` (**6 passed (1.4m)** across `mobile` (`390×844`) and `desktop` (`1440×900`)).

## 2026-12-14: Gemini Chat Turn-Alternation & Greeting Fix Verification
- **Root Cause Fixed (`apps/backend/src/lib/luxe-ai-chat.ts`)**:
  - Added `buildGeminiContents` to strip leading `assistant` (`model`) turns (such as the drawer's initial welcome message) and merge consecutive same-role turns so Gemini always receives a strictly alternating sequence starting and ending with `user`.
  - Added plain-greeting detection in `buildSandboxChatResponse` so `"hello"` returns a welcome reply (`products: []`) instead of dumping 3 fallback products.
- **Backend Typecheck & Unit Tests (`task-5906`)**:
  - `pnpm --filter @dtc/backend exec tsc --noEmit && pnpm --filter @dtc/backend test` -> exited `0` (**24 test files passed (24), 143 tests passed (143)**, including 9/9 in `tests/luxe-ai-chat.test.ts`).
- **Live UI-History Check & Playwright E2E Suite (`task-5915`)**:
  - `POST /store/ai/chat` with `history: [{ role: "assistant", content: "Hi! I am your Luxe & Lace stylist." }]` and `message: "hello"` returned HTTP `200`, `mode: "live_gemini"`, `productCount: 0`, and a natural Gemini greeting.
  - `pnpm exec playwright test tests/e2e/phase6-ai-stylist.spec.ts` -> exited `0` (**6 passed (1.7m)** across `mobile` and `desktop`).

## 2026-12-14: Luxe AI Rebrand, Logo "A" Swatches & Streaming Verification (`390×844` & `1440×900`)
- **Storefront Typecheck, ESLint & Build (`task-5942` + `task-5946`)**:
  - `pnpm --filter @dtc/storefront exec tsc --noEmit` and `pnpm --filter @dtc/storefront exec eslint src` exited `0` (`0` errors).
  - `pnpm --filter @dtc/storefront build` (`task-5946`) exited `0` (`19/19` static routes + dynamic routes built).
- **Playwright E2E Suite (`task-5993`)**:
  - `pnpm exec playwright test tests/e2e/phase6-ai-stylist.spec.ts` against restarted `:18000` & `:9002` -> exited `0` (**6 passed (1.7m)** across `mobile` (`390×844`) and `desktop` (`1440×900`)).
- **Visual Inspection (`task-5998`)**:
  - Captured and visually inspected `luxe_ai_desktop.png` and `luxe_ai_mobile.png` via `read_file`, confirming the `Luxe AI` header & FAB monogram `A`, swatch `A` colour pills (`Burgundy`, `Black`, `Warm Nude`, `Cocoa`), and progressive layout across desktop and mobile.

## 2026-12-14: Vercel & GitHub Deployment Readiness Verification
- **Storefront Typecheck, ESLint & Production Build (`task-6042`)**:
  - `pnpm --filter @dtc/storefront exec tsc --noEmit && pnpm --filter @dtc/storefront exec eslint src && pnpm --filter @dtc/storefront build` -> exited `0` (`0` errors, `19/19` static routes + dynamic routes built).
- **Git Hygiene Check**:
  - Verified `git ls-files .env apps/backend/.env apps/storefront/.env.local` returns empty (zero secret files tracked) and verified `apps/backend/static/` test upload/derivative patterns are ignored via `.gitignore`.

## 2026-12-14: Vercel Backend & Blob Storage Package Verification
- **`@vercel/blob@2.9.0`**: Verified on npm (`npm view @vercel/blob version dist-tags --json` -> `latest: 2.9.0`) and installed into `@dtc/backend` via `pnpm --filter @dtc/backend add @vercel/blob@2.9.0`. Used per Vercel Storage skill (`vercel-storage`) for persistent media uploads (`put`, `del`) instead of ephemeral container local disk (`@medusajs/medusa/file-local`).
