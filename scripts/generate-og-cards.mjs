import { readFileSync, writeFileSync, mkdirSync } from "node:fs"
import { resolve, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { createRequire } from "node:module"

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, "..")
const require = createRequire(import.meta.url)

// Resolve playwright from root and sharp from storefront workspace
const { chromium } = require(resolve(root, "node_modules/@playwright/test"))
const sharp = require(resolve(root, "apps/storefront/node_modules/sharp"))

async function toDataUri(absPath, { width, height, fit = "cover", position = "top" } = {}) {
  let buf = readFileSync(absPath)
  if (width || height) {
    buf = await sharp(buf)
      .resize(width, height, { fit, position })
      .jpeg({ quality: 92 })
      .toBuffer()
    return `data:image/jpeg;base64,${buf.toString("base64")}`
  }
  const ext = absPath.endsWith(".png") ? "png" : "jpeg"
  return `data:image/${ext};base64,${buf.toString("base64")}`
}

async function renderCard(browser, html, outPaths, { jpegQuality = 90 } = {}) {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    deviceScaleFactor: 2,
  })
  await page.setContent(html, { waitUntil: "load" })
  // Allow Google Fonts a brief window to settle if reachable
  await Promise.race([
    page.evaluate(() => document.fonts?.ready).catch(() => {}),
    page.waitForTimeout(2500),
  ])
  await page.waitForTimeout(250)

  const pngBuffer = await page.screenshot({ type: "png" })
  await page.close()

  const optimized = await sharp(pngBuffer)
    .resize(1200, 630, { kernel: "lanczos3" })
    .jpeg({ quality: jpegQuality, mozjpeg: true, progressive: true })
    .toBuffer()

  for (const outPath of outPaths) {
    mkdirSync(dirname(outPath), { recursive: true })
    writeFileSync(outPath, optimized)
    console.log(`Wrote ${outPath} (${(optimized.length / 1024).toFixed(1)} KiB)`)
  }
}

async function main() {
  const logoLightUri = await toDataUri(
    resolve(root, "apps/storefront/public/brand/logo-horizontal-light.png")
  )
  const lookSeamlessUri = await toDataUri(
    resolve(root, "assets/seed-media/look-01-everyday-seamless.jpeg"),
    { width: 900, height: 1125, position: "top" }
  )
  const lookLaceUri = await toDataUri(
    resolve(root, "assets/seed-media/look-02-midnight-lace.jpeg"),
    { width: 900, height: 1125, position: "right top" }
  )
  const satinLaceUri = await toDataUri(
    resolve(root, "assets/seed-media/editorial-new-arrivals.jpeg"),
    { width: 1400, height: 900, position: "center" }
  )

  const browser = await chromium.launch({
    headless: true,
    executablePath: "/usr/bin/google-chrome",
  })

  try {
    // 1. Storefront Link Preview Card (1200x630)
    const storefrontHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,300;9..144,400;9..144,500&family=Inter:wght@400;500;600&display=swap" rel="stylesheet" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1200px;
    height: 630px;
    overflow: hidden;
    background: #120D0B;
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
    color: #F7F5F2;
  }
  .canvas {
    position: relative;
    width: 1200px;
    height: 630px;
    background:
      radial-gradient(900px 560px at 14% 12%, rgba(229, 194, 159, 0.12), transparent 62%),
      radial-gradient(640px 420px at 56% 95%, rgba(225, 29, 72, 0.11), transparent 60%),
      linear-gradient(135deg, #16100D 0%, #120D0B 55%, #0D0908 100%);
    overflow: hidden;
  }
  .frame {
    position: absolute;
    inset: 20px;
    border: 1px solid rgba(247, 245, 242, 0.10);
    border-radius: 22px;
    pointer-events: none;
    z-index: 10;
  }
  .left {
    position: absolute;
    left: 0;
    top: 0;
    width: 650px;
    height: 630px;
    padding: 58px 48px 54px 66px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    z-index: 5;
  }
  .top-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }
  .logo {
    height: 44px;
    width: auto;
    display: block;
    object-fit: contain;
    filter: drop-shadow(0 2px 12px rgba(0, 0, 0, 0.35));
  }
  .eyebrow-row {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 18px;
  }
  .accent-line {
    width: 34px;
    height: 2px;
    border-radius: 2px;
    background: #E11D48;
  }
  .eyebrow {
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.22em;
    text-transform: uppercase;
    color: #E5C29F;
  }
  .headline {
    font-family: 'Fraunces', Georgia, serif;
    font-weight: 400;
    font-size: 56px;
    line-height: 1.03;
    letter-spacing: -0.022em;
    color: #FAF6F1;
    max-width: 520px;
  }
  .headline em {
    font-style: italic;
    color: #E5C29F;
  }
  .subtitle {
    margin-top: 20px;
    font-size: 17px;
    line-height: 1.5;
    color: rgba(247, 245, 242, 0.74);
    max-width: 470px;
    font-weight: 400;
  }
  .bottom {
    display: flex;
    align-items: center;
    gap: 18px;
  }
  .domain-pill {
    display: inline-flex;
    align-items: center;
    gap: 9px;
    padding: 9px 18px;
    border-radius: 999px;
    background: rgba(247, 245, 242, 0.08);
    border: 1px solid rgba(247, 245, 242, 0.16);
    font-size: 14px;
    font-weight: 500;
    letter-spacing: 0.01em;
    color: #FAF6F1;
  }
  .domain-dot {
    width: 7px;
    height: 7px;
    border-radius: 999px;
    background: #E11D48;
  }
  .meta-text {
    font-size: 13px;
    font-weight: 500;
    letter-spacing: 0.04em;
    color: rgba(229, 194, 159, 0.84);
  }
  /* Right editorial photo collage */
  .media {
    position: absolute;
    right: 42px;
    top: 40px;
    bottom: 40px;
    width: 506px;
    display: grid;
    grid-template-columns: 1.04fr 0.96fr;
    gap: 14px;
    z-index: 3;
  }
  .photo-card {
    position: relative;
    border-radius: 18px;
    overflow: hidden;
    border: 1px solid rgba(247, 245, 242, 0.14);
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
    background: #1C1410;
  }
  .photo-card.tall {
    margin-top: 0;
    margin-bottom: 26px;
  }
  .photo-card.offset {
    margin-top: 28px;
    margin-bottom: 0;
  }
  .photo-card img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center 12%;
    display: block;
  }
  .photo-shade {
    position: absolute;
    inset: 0;
    background: linear-gradient(180deg, rgba(18, 13, 11, 0) 56%, rgba(18, 13, 11, 0.72) 100%);
  }
  .photo-label {
    position: absolute;
    left: 14px;
    right: 14px;
    bottom: 13px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: rgba(250, 246, 241, 0.92);
  }
  .photo-num {
    font-family: 'Inter', sans-serif;
    color: #E5C29F;
    font-weight: 500;
  }
</style>
</head>
<body>
  <div class="canvas">
    <div class="left">
      <div class="top-row">
        <img class="logo" src="${logoLightUri}" alt="Luxe & Lace" />
      </div>

      <div>
        <div class="eyebrow-row">
          <span class="accent-line"></span>
          <span class="eyebrow">Nairobi &middot; Kenya</span>
        </div>
        <h1 class="headline">Elevated<br />Intimates &amp;<br /><em>Essentials</em></h1>
        <p class="subtitle">Seamless comfort, scalloped lace &amp; satin sleepwear &mdash; discreetly delivered across Kenya.</p>
      </div>

      <div class="bottom">
        <span class="domain-pill">
          <span class="domain-dot"></span>
          luxe.cift.systems
        </span>
        <span class="meta-text">Discreet &middot; M-Pesa &middot; Card</span>
      </div>
    </div>

    <div class="media">
      <div class="photo-card tall">
        <img src="${lookSeamlessUri}" alt="Everyday Seamless Collection" />
        <div class="photo-shade"></div>
        <div class="photo-label">
          <span>Seamless</span>
          <span class="photo-num">01</span>
        </div>
      </div>
      <div class="photo-card offset">
        <img src="${lookLaceUri}" alt="Midnight Lace Collection" style="object-position: 86% 12%;" />
        <div class="photo-shade"></div>
        <div class="photo-label">
          <span>Midnight Lace</span>
          <span class="photo-num">02</span>
        </div>
      </div>
    </div>

    <div class="frame"></div>
  </div>
</body>
</html>`

    await renderCard(
      browser,
      storefrontHtml,
      [
        resolve(root, "apps/storefront/src/app/opengraph-image.jpg"),
        resolve(root, "apps/storefront/src/app/twitter-image.jpg"),
      ],
      { jpegQuality: 90 }
    )

    // 2. Backend / Admin Console Link Preview Card (1200x630)
    const adminHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,300;9..144,400;9..144,500&family=Inter:wght@400;500;600&display=swap" rel="stylesheet" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1200px;
    height: 630px;
    overflow: hidden;
    background: #0D0A09;
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
    color: #F7F5F2;
  }
  .canvas {
    position: relative;
    width: 1200px;
    height: 630px;
    background: #0D0A09;
    overflow: hidden;
  }
  .bg-photo {
    position: absolute;
    right: -40px;
    top: 0;
    width: 780px;
    height: 630px;
    object-fit: cover;
    object-position: center;
    opacity: 0.42;
    filter: saturate(0.85) contrast(1.08);
  }
  .scrim {
    position: absolute;
    inset: 0;
    background:
      linear-gradient(90deg, #0D0A09 0%, #110C0A 46%, rgba(13, 10, 9, 0.72) 72%, rgba(13, 10, 9, 0.36) 100%),
      radial-gradient(620px 380px at 14% 85%, rgba(229, 194, 159, 0.10), transparent 65%),
      linear-gradient(180deg, rgba(13, 10, 9, 0.35) 0%, rgba(13, 10, 9, 0) 25%, rgba(13, 10, 9, 0.65) 100%);
  }
  .frame {
    position: absolute;
    inset: 22px;
    border: 1px solid rgba(247, 245, 242, 0.11);
    border-radius: 22px;
    pointer-events: none;
    z-index: 10;
  }
  .content {
    position: relative;
    z-index: 5;
    width: 100%;
    height: 100%;
    padding: 58px 66px 54px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .logo {
    height: 42px;
    width: auto;
    display: block;
    object-fit: contain;
  }
  .status-pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 8px 16px;
    border-radius: 999px;
    background: rgba(18, 13, 11, 0.65);
    border: 1px solid rgba(229, 194, 159, 0.28);
    backdrop-filter: blur(8px);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: #E5C29F;
  }
  .status-dot {
    width: 7px;
    height: 7px;
    border-radius: 999px;
    background: #1F9D55;
    box-shadow: 0 0 10px rgba(31, 157, 85, 0.7);
  }
  .main {
    max-width: 680px;
  }
  .eyebrow-row {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 18px;
  }
  .accent-line {
    width: 34px;
    height: 2px;
    border-radius: 2px;
    background: #E5C29F;
  }
  .eyebrow {
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.22em;
    text-transform: uppercase;
    color: rgba(229, 194, 159, 0.92);
  }
  .headline {
    font-family: 'Fraunces', Georgia, serif;
    font-weight: 400;
    font-size: 62px;
    line-height: 1.03;
    letter-spacing: -0.025em;
    color: #FAF6F1;
  }
  .headline em {
    font-style: italic;
    color: #E5C29F;
  }
  .subtitle {
    margin-top: 18px;
    font-size: 18px;
    line-height: 1.5;
    color: rgba(247, 245, 242, 0.76);
    max-width: 580px;
  }
  .pills {
    margin-top: 26px;
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }
  .pill {
    padding: 8px 15px;
    border-radius: 999px;
    background: rgba(247, 245, 242, 0.06);
    border: 1px solid rgba(247, 245, 242, 0.14);
    font-size: 13px;
    font-weight: 500;
    color: rgba(250, 246, 241, 0.88);
  }
  .footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .host {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    padding: 9px 18px;
    border-radius: 999px;
    background: rgba(247, 245, 242, 0.08);
    border: 1px solid rgba(247, 245, 242, 0.16);
    font-size: 14px;
    font-weight: 500;
    color: #FAF6F1;
  }
  .lock-note {
    font-size: 12px;
    font-weight: 500;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: rgba(247, 245, 242, 0.56);
  }
</style>
</head>
<body>
  <div class="canvas">
    <img class="bg-photo" src="${satinLaceUri}" alt="" />
    <div class="scrim"></div>

    <div class="content">
      <div class="header">
        <img class="logo" src="${logoLightUri}" alt="Luxe & Lace" />
        <span class="status-pill">
          <span class="status-dot"></span>
          Admin Console
        </span>
      </div>

      <div class="main">
        <div class="eyebrow-row">
          <span class="accent-line"></span>
          <span class="eyebrow">Operations &amp; Commerce Engine</span>
        </div>
        <h1 class="headline">Store <em>Command</em><br />Centre</h1>
        <p class="subtitle">Manage orders, catalog, lookbook styling, Kenya fulfillment, WhatsApp alerts &amp; Luxe AI operations.</p>
        <div class="pills">
          <span class="pill">Orders &amp; Dispatch</span>
          <span class="pill">Catalog &amp; Looks</span>
          <span class="pill">M-Pesa &amp; Paystack</span>
          <span class="pill">Luxe AI</span>
        </div>
      </div>

      <div class="footer">
        <span class="host">luxe-backend-messos-projects.vercel.app</span>
        <span class="lock-note">Authorized Team Access Only</span>
      </div>
    </div>

    <div class="frame"></div>
  </div>
</body>
</html>`

    await renderCard(
      browser,
      adminHtml,
      [resolve(root, "apps/backend/src/assets/og-admin.jpg")],
      { jpegQuality: 90 }
    )

    // Copy square Luxe & Lace icon for backend favicon
    const iconBuf = readFileSync(resolve(root, "apps/storefront/src/app/icon.png"))
    const adminFavicon = await sharp(iconBuf).resize(180, 180).png().toBuffer()
    mkdirSync(resolve(root, "apps/backend/src/assets"), { recursive: true })
    writeFileSync(resolve(root, "apps/backend/src/assets/favicon.png"), adminFavicon)
    console.log(
      `Wrote apps/backend/src/assets/favicon.png (${(adminFavicon.length / 1024).toFixed(1)} KiB)`
    )
  } finally {
    await browser.close()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
