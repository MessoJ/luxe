import { revalidatePath, revalidateTag } from "next/cache"
import { NextRequest, NextResponse } from "next/server"

export async function POST(req: NextRequest) {
  const configuredSecret = process.env.REVALIDATE_SECRET
  if (configuredSecret) {
    const provided = req.headers.get("x-revalidate-secret")
    if (provided !== configuredSecret) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
    }
  }

  let body: { tags?: unknown } = {}
  try {
    body = (await req.json()) as { tags?: unknown }
  } catch {
    body = {}
  }

  const tags = Array.isArray(body.tags)
    ? body.tags.filter((tag): tag is string => typeof tag === "string" && tag.length > 0)
    : ["content-blocks", "storefront"]

  for (const tag of tags) {
    revalidateTag(tag, { expire: 0 })
  }

  if (
    tags.some((tag) =>
      ["storefront", "content-blocks", "marketing-config"].includes(tag)
    )
  ) {
    revalidatePath("/", "layout")
  }

  return NextResponse.json({ revalidated: true, tags })
}
