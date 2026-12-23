import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";

let cachedOgBytes: Buffer | null = null;

function loadOgAdmin(): Buffer | null {
  if (cachedOgBytes) {
    return cachedOgBytes;
  }

  const candidates = [
    resolve(process.cwd(), "src/assets/og-admin.jpg"),
    resolve(process.cwd(), "assets/og-admin.jpg"),
    resolve(__dirname, "../../../assets/og-admin.jpg"),
  ];

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      cachedOgBytes = readFileSync(candidate);
      return cachedOgBytes;
    }
  }

  return null;
}

export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  const bytes = loadOgAdmin();
  if (!bytes) {
    res.status(404).send("Not found");
    return;
  }

  res
    .status(200)
    .setHeader("Content-Type", "image/jpeg")
    .setHeader("Cache-Control", "public, max-age=86400, s-maxage=604800, immutable")
    .setHeader("Content-Length", String(bytes.length))
    .send(bytes);
}
