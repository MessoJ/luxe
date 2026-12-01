<p align="center">
  <a href="https://www.medusajs.com">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://user-images.githubusercontent.com/59018053/229103275-b5e482bb-4601-46e6-8142-244f531cebdb.svg">
    <source media="(prefers-color-scheme: light)" srcset="https://user-images.githubusercontent.com/59018053/229103726-e5b529a3-9b3f-4970-8a1f-c6af37f087bf.svg">
    <img alt="Medusa logo" src="https://user-images.githubusercontent.com/59018053/229103726-e5b529a3-9b3f-4970-8a1f-c6af37f087bf.svg">
    </picture>
  </a>
</p>
<h1 align="center">
  Luxe & Lace
</h1>

<h4 align="center">
  <a href="https://docs.medusajs.com">Documentation</a> |
  <a href="https://www.medusajs.com">Website</a>
</h4>

<p align="center">
  Building blocks for digital commerce
</p>
<p align="center">
  <a href="https://github.com/medusajs/medusa/blob/develop/LICENSE">
    <img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="Medusa is released under the MIT license." />
  </a>
  <a href="https://circleci.com/gh/medusajs/medusa">
    <img src="https://circleci.com/gh/medusajs/medusa.svg?style=shield" alt="Current CircleCI build status." />
  </a>
  <a href="https://github.com/medusajs/medusa/blob/develop/CONTRIBUTING.md">
    <img src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg?style=flat" alt="PRs welcome!" />
  </a>
    <a href="https://www.producthunt.com/posts/medusa"><img src="https://img.shields.io/badge/Product%20Hunt-%231%20Product%20of%20the%20Day-%23DA552E" alt="Product Hunt"></a>
  <a href="https://discord.gg/xpCwq3Kfn8">
    <img src="https://img.shields.io/badge/chat-on%20discord-7289DA.svg" alt="Discord Chat" />
  </a>
  <a href="https://twitter.com/intent/follow?screen_name=medusajs">
    <img src="https://img.shields.io/twitter/follow/medusajs.svg?label=Follow%20@medusajs" alt="Follow @medusajs" />
  </a>
</p>

# Luxe & Lace

Luxe & Lace is a Kenya-first clothing and lingerie store built with Medusa v2 and Next.js. The project is scaffolded from Medusa's DTC starter; storefront and catalog work follows [the build plan](./docs/PLAN.md) and [design spec](./docs/design-spec.md).

## Features

- All of [Medusa's commerce features](https://docs.medusajs.com/resources/commerce-modules)
- Multi-region support with automatic country detection
- Product catalog with variant selection
- Cart with promotion codes
- Multi-step checkout with shipping and payment
- Customer accounts with order history and address management
- Order transfer between accounts

## Getting Started

### Hosting

The hosting target is not selected yet. Vercel and Appwrite are under consideration; Phase 0 setup is local and deployment-agnostic.

### Local Installation

> **Prerequisites:**
>
> - [Node.js](https://nodejs.org/) v22.23.4+
> - [Docker Compose](https://docs.docker.com/compose/)
> - [pnpm](https://pnpm.io/) v12.14.0

1. Copy the local infrastructure environment and replace both placeholders with local-only values:

```bash
cp .env.example .env
```

2. Start PostgreSQL, Redis and Meilisearch:

```bash
docker compose up -d
```

3. Configure the backend environment. Set `DATABASE_URL` to use the same local PostgreSQL password as `.env`, set `MEILISEARCH_API_KEY` to the same value as `MEILI_MASTER_KEY` in the root `.env`, and replace both development-secret placeholders:

```bash
cp apps/backend/.env.example apps/backend/.env
```

4. Install dependencies and run migrations:

```bash
pnpm install
pnpm --filter @dtc/backend exec medusa db:migrate
```

5. Create the local admin account. Keep the password in your shell environment or password manager; do not commit it:

```bash
pnpm --filter @dtc/backend exec medusa user -e "$OWNER_EMAIL" -p "$OWNER_PASSWORD"
```

6. Start the backend and storefront in separate terminals:

```bash
pnpm backend:dev
```

```bash
pnpm storefront:dev
```

7. Open the admin at `http://localhost:9000/app`, create a publishable API key, then set it in the storefront environment:

```bash
cp apps/storefront/.env.example apps/storefront/.env.local
```

Set `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` in `apps/storefront/.env.local`. The default storefront country code is `ke`; the matching Kenya/KES region is configured in Phase 1.

10. Start the storefront:

```bash
cd apps/storefront
pnpm dev
```

The storefront runs on `http://localhost:8000`.

You can also start both the backend and storefront from the root:

```bash
pnpm dev
```

### Quality checks

Run the checks used by CI from the repository root:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm check:no-mocks
```

After bulk product changes made while the backend is stopped, rebuild the search index:

```bash
pnpm --filter @dtc/backend exec medusa exec ./src/scripts/reindex-product-search.ts
```

Playwright is configured for mobile (390×844) and desktop (1440×900). The E2E command allows an empty suite until storefront flows are added.

## Project Structure

```text
apps/
├── backend/      # Medusa application: API routes, workflows, modules, admin extensions
└── storefront/   # Next.js storefront (optional)
```

## Building with AI Agents

This repo is set up for AI coding agents such as Claude Code, Cursor, and Codex:

- [`AGENTS.md`](./AGENTS.md) holds the project's commands, conventions, and off-limits paths. `CLAUDE.md` points to it.
- Installed `@medusajs/*` packages ship their own `AGENTS.md` in `node_modules`, documenting the API of the exact version you have installed.
- Install the [Medusa agent skills](https://docs.medusajs.com/learn/introduction/build-with-llms-ai/agentic-skills) and [MCP server](https://docs.medusajs.com/learn/introduction/build-with-llms-ai/mcp-server) for documentation-backed answers:

```bash
claude mcp add --transport http medusa https://docs.medusajs.com/mcp
```

- If you deploy on [Medusa Cloud](https://cloud.medusajs.com), add the Medusa Cloud MCP server so your agent can inspect deployments, build and runtime logs, environment variables, and your store's data. It authenticates with your Medusa Cloud account:

```bash
claude mcp add --transport http medusa-cloud https://cloud.medusajs.com/mcp
```

## Configuration

The storefront is configured via environment variables in `apps/storefront/.env.local`:

| Variable | Description | Default |
|----------|-------------|---------|
| `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` | Publishable API key from your Medusa backend | — |
| `NEXT_PUBLIC_MEDUSA_BACKEND_URL` | URL of your Medusa backend | `http://localhost:9000` |
| `BACKEND_URL` | Public base URL of the backend used by the local File Module provider | `http://localhost:9000` |
| `NEXT_PUBLIC_DEFAULT_REGION` | Default region country code | `ke` |
| `NEXT_PUBLIC_BASE_URL` | Base URL of the storefront | `http://localhost:8000` |
| `NEXT_PUBLIC_STRIPE_KEY` | Stripe publishable key (optional) | — |
| `NEXT_PUBLIC_ADYEN_CLIENT_KEY` | Adyen client key (optional), when the Adyen payment provider is registered in the backend | — |
| `NEXT_PUBLIC_ADYEN_ENVIRONMENT` | Adyen environment, `test` or `live` (optional) | `test` |

## Resources

- [Medusa Documentation](https://docs.medusajs.com)
- [Medusa Cloud](https://cloud.medusajs.com)
- [Build with AI agents](https://docs.medusajs.com/learn/introduction/build-with-llms-ai)
- [Medusa docs for LLMs (`llms.txt`)](https://docs.medusajs.com/llms.txt)
