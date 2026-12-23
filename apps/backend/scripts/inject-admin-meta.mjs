import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { resolve, dirname } from "node:path"
import { fileURLToPath } from "node:url"

const __dirname = dirname(fileURLToPath(import.meta.url))
const backendRoot = resolve(__dirname, "..")
const indexPath = resolve(backendRoot, ".medusa/server/public/admin/index.html")

if (!existsSync(indexPath)) {
  console.warn(`[inject-admin-meta] Skipped: ${indexPath} not found.`)
  process.exit(0)
}

const origin = (
  process.env.BACKEND_URL || "https://luxe-backend-messos-projects.vercel.app"
).replace(/\/+$/, "")

const title = "Luxe &amp; Lace — Admin Console"
const description =
  "Store Command Centre for Luxe &amp; Lace. Manage orders, catalog, lookbook styling, Kenya fulfillment, WhatsApp alerts &amp; Luxe AI operations."
const ogImage = `${origin}/brand/og-admin`
const favicon = `${origin}/brand/favicon`

const metaBlock = `<!-- luxe-admin-meta-start -->
        <title>${title}</title>
        <meta name="description" content="${description}" />
        <meta name="robots" content="noindex, nofollow" />
        <meta name="theme-color" content="#0D0A09" />
        <link rel="icon" type="image/png" href="${favicon}" />
        <link rel="apple-touch-icon" href="${favicon}" />
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="Luxe &amp; Lace Admin" />
        <meta property="og:title" content="${title}" />
        <meta property="og:description" content="${description}" />
        <meta property="og:url" content="${origin}/app" />
        <meta property="og:image" content="${ogImage}" />
        <meta property="og:image:secure_url" content="${ogImage}" />
        <meta property="og:image:type" content="image/jpeg" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content="Luxe &amp; Lace — Store Command Centre" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="${title}" />
        <meta name="twitter:description" content="${description}" />
        <meta name="twitter:image" content="${ogImage}" />
        <!-- luxe-admin-meta-end -->`

let html = readFileSync(indexPath, "utf8")

// Remove any prior injected block so the script is idempotent
html = html.replace(
  /<!-- luxe-admin-meta-start -->[\s\S]*?<!-- luxe-admin-meta-end -->\s*/g,
  ""
)

// Replace Medusa's empty placeholder favicon with our branded metadata block
const placeholderRegex =
  /<link\s+rel="icon"\s+href="data:,"\s+data-placeholder-favicon\s*\/?>/i

if (placeholderRegex.test(html)) {
  html = html.replace(placeholderRegex, metaBlock)
} else if (html.includes("</head>")) {
  html = html.replace("</head>", `  ${metaBlock}\n    </head>`)
} else {
  throw new Error(`[inject-admin-meta] Could not find </head> in ${indexPath}`)
}

writeFileSync(indexPath, html, "utf8")
console.log(`[inject-admin-meta] Injected Luxe & Lace OG metadata into ${indexPath}`)
