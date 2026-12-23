import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";

let cachedFaviconBytes: Buffer | null = null;

function loadFavicon(): Buffer | null {
  if (cachedFaviconBytes) {
    return cachedFaviconBytes;
  }

  const candidates = [
    resolve(process.cwd(), "src/assets/favicon.png"),
    resolve(process.cwd(), "assets/favicon.png"),
    resolve(__dirname, "../../../assets/favicon.png"),
  ];

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      cachedFaviconBytes = readFileSync(candidate);
      return cachedFaviconBytes;
    }
  }

  return null;
}

export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  const bytes = loadFavicon();
  if (!bytes) {
    res.status(404).send("Not found");
    return;
  }

  res
    .status(200)
    .setHeader("Content-Type", "image/png")
    .setHeader("Cache-Control", "public, max-age=86400, s-maxage=604800, immutable")
    .setHeader("Content-Length", String(bytes.length))
    .send(bytes);
}
