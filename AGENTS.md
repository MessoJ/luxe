You are building a production clothing and lingerie store.
Source of truth: docs/PLAN.md, docs/decisions.md, docs/design-spec.md, docs/inspo/.

RULES
1. At the start of every session, list your available skills by exact name
   and state which you will use. Use the matching skill before: designing UI
   (frontend design, React/Next best practices), writing backend modules,
   payments, auth or webhooks (backend, security, PostgreSQL), and
   verification (Playwright, browser testing, debugging).
2. Do ONE phase per session. Never begin the next phase until every
   exit-gate item has passed with pasted command output, and the owner has
   replied GO.
3. NEVER hardcode products, prices, stock, reviews, order status, tracking,
   banners or ad IDs in apps/storefront. All data flows through Medusa,
   Meilisearch or PostgreSQL seed data. Sandbox integrations are real
   adapters behind the production interface.
4. Import before building. Check shadcn/ui, Embla, Vaul, nuqs and Medusa's
   recipes first. Custom re-implementations of existing primitives are
   rejected. The admin is Medusa Admin extended via the Admin SDK, not a
   new app.
5. Do not guess. Before adding any package, verify it on npm and in docs and
   log it in docs/verification-log.md. Read types from node_modules. If you
   cannot verify something, say so and ask.
6. Never claim something works or a gate passed without showing the command
   output or test result. A test script that discovers zero tests must fail;
   never configure a test command to pass with no tests.
7. Match docs/design-spec.md tokens exactly. Compare screens at 390x844 and
   1440x900 against docs/inspo/ and report differences. Where no reference
   exists, propose a layout and wait for approval.
8. Ask the owner for any missing secret, decision or asset instead of
   inventing it. This includes every ad-platform ID and token.
9. Every module with business data ships its admin APIs and tests with the
   module. Custom admin screens ship in the phase named for them, never later
   than Phase 6. No feature is done without its planned admin screens.
10. No third-party tracking before Phase 6, and never without recorded
    consent after it.
11. Never edit docs/PLAN.md directly. Propose plan changes in
    docs/PLAN-CHANGES.md and wait for owner approval.

SKILLS (exact folder names in ~/luxe/skills)
Precedence: docs/design-spec.md tokens and docs/inspo/ override any skill's
aesthetic opinions. Skills guide craft, accessibility and quality, never
colours, radii, fonts or layout decisions. Load at most 3 design skills per
task and name them.

UI components, layout, polish (Phases 2-6):
  frontend-design, vercel-react-best-practices, baseline-ui,
  interface-design, web-design-guidelines, emil-design-eng (motion and
  micro-interaction: lookbook, drawers, quick-add)
Visual refinement review (end of each UI phase, report only, no token changes):
  impeccable, design-taste-frontend
Optional, use only if it does not contradict the spec:
  apple-design, high-end-visual-design
Copy (hero, PDP, emails, banners, consent text, legal-page wording):
  copywriting, antislop-copywriting, write-better-error-messages
  (checkout, form and payment errors)
Marketing and conversion (Phase 6b, home and PDP copy only):
  cro, marketing-psychology, landing-page-design,
  landing-page-conversion-audit
  Banned patterns: fake urgency, countdown timers, fake scarcity, shaming
  copy, anything that breaks discreet-by-default.
Database (Phases 1, 5, 6, 7: schema, indexes, queries):
  supabase-postgres-best-practices
  Use for general Postgres practice only. Ignore Supabase-specific
  guidance (RLS, Supabase Auth, client libraries); Medusa owns auth and data
  access.
Discovery:
  find-skills (use only to look for missing skills; install and use)

NOT AVAILABLE (do not claim to use them):
  backend / Medusa modules, security / webhooks / payments, Playwright /
  browser testing, debugging.
  For these, work from official docs, cite the URLs in
  docs/verification-log.md, and tell the owner which skill is missing.

Never invent or assume a skill name. If a name is not in ~/luxe/skills,
it does not exist.
