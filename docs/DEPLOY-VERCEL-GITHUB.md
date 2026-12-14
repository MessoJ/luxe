# Deploying Luxe & Lace to Vercel via GitHub

This monorepo splits into two runtime services:
1. **Storefront (`apps/storefront`)** — Next.js 16 app deployed to **Vercel** directly from GitHub (`https://github.com/exoin/luxe.git`, branch `main`).
2. **Backend (`apps/backend`)** — Medusa v2 server + Admin portal + PostgreSQL + Meilisearch + Redis, hosted on a persistent Node/container host (e.g. Railway, Render, Fly.io, or Medusa Cloud) because Medusa runs long-lived HTTP APIs, Admin Vite bundles, and background jobs.

---

## 1. Before Pushing to GitHub

Verify no `.env` secrets or generated local uploads are staged or untracked before pushing:

```bash
git status --short
```

Ensure `.env`, `apps/backend/.env`, `apps/storefront/.env.local`, `**/.medusa/`, and test uploads under `apps/backend/static/` stay ignored.

---

## 2. Deploy the Medusa Backend First

Because the storefront calls `NEXT_PUBLIC_MEDUSA_BACKEND_URL` at build time and runtime, deploy `apps/backend` first and note its public HTTPS URL (for example `https://api.yourdomain.com`).

Set these key backend environment variables on your backend host:
- `DATABASE_URL` (PostgreSQL connection string)
- `REDIS_URL`
- `MEILISEARCH_HOST` and `MEILISEARCH_API_KEY`
- `JWT_SECRET` and `COOKIE_SECRET` (strong random production secrets)
- `BACKEND_URL` (public HTTPS URL of your Medusa backend)
- `STOREFRONT_URL` (your production Vercel domain, e.g. `https://luxe-storefront.vercel.app`)
- `STORE_CORS` (include both production domain and `https://*.vercel.app` preview URLs if desired)
- `ADMIN_CORS` and `AUTH_CORS` (your backend public URL and any custom Admin origin)
- `REVALIDATE_SECRET` (shared secret matching `apps/storefront`)
- `GEMINI_API_KEY`, `GEMINI_CHAT_MODEL=gemini-3.5-flash-lite`, `GEMINI_TRYON_MODEL=gemini-2.5-flash-image`
- `LUXE_DEVELOPER_SECURITY_KEY` (private 32-byte developer audit key)
- Payment / Email / WhatsApp keys as you activate them (`PAYSTACK_*`, `DARAJA_*`, `RESEND_*`, `WHATSAPP_*`, `GOOGLE_*`, `APPLE_*`).

---

## 3. Import the GitHub Repo into Vercel

1. Open **Vercel Dashboard → Add New… → Project** and import `exoin/luxe` (`main` branch).
2. Configure **Project Settings** before the first deploy:
   - **Framework Preset**: `Next.js` (also declared in `apps/storefront/vercel.json`)
   - **Root Directory**: `apps/storefront`
   - **Package Manager**: `pnpm` (`packageManager: pnpm@12.14.0` in root `package.json`)
   - **Node.js Version**: `22.x`
3. Add **Environment Variables** in Vercel (`Production` and `Preview`):

| Variable | Required | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` | Yes | Copy from Medusa Admin (`Settings -> Publishable API Keys`) |
| `NEXT_PUBLIC_MEDUSA_BACKEND_URL` | Yes | Public HTTPS URL of your deployed Medusa backend (no trailing slash) |
| `NEXT_PUBLIC_DEFAULT_REGION` | Yes | `ke` |
| `NEXT_PUBLIC_BASE_URL` | Recommended | Your production storefront URL (falls back to `VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL` automatically) |
| `REVALIDATE_SECRET` | Recommended | Must match `REVALIDATE_SECRET` on the backend |
| `MEDUSA_CLOUD_S3_HOSTNAME` | Optional | Set if product media is served from external S3 |
| `MEDUSA_CLOUD_S3_PATHNAME` | Optional | Matching path prefix for S3 images (e.g. `/**`) |

4. Trigger **Deploy**. Subsequent pushes to `main` automatically build and deploy to Vercel, and pull requests create Vercel Preview deployments.

---

## 4. Post-Deploy Smoke Checklist

1. Confirm `GET https://<your-storefront>/ke` returns HTTP `200` and renders seeded categories, lookbook stage, and hero imagery.
2. Confirm `/ke/search`, `/ke/store`, and `/ke/products/<handle>` load live pricing (`KES`) from `NEXT_PUBLIC_MEDUSA_BACKEND_URL`.
3. Open **Luxe AI** (`AI Stylist` / `Luxe AI`) and verify `"Show me seamless bras"` responds (`Gemini`) and adds items cleanly to the bag.
4. Update `STOREFRONT_URL` and `STORE_CORS` on the Medusa backend with the final Vercel URL (and custom domain once attached).
