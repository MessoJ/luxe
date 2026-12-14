import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { runAiShoppingChat } from "../../../../lib/luxe-ai-chat"
import { inspectAiTextInput } from "../../../../lib/luxe-ai-security"

const ChatBodySchema = z.object({
  message: z.string().min(1).max(1500),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().min(1).max(1500),
      }),
    )
    .max(12)
    .optional(),
})

export async function POST(
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> {
  const parsed = ChatBodySchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({
      message: "Please enter a valid shopping question or request.",
      error: "Please enter a valid shopping question or request.",
    })
    return
  }

  const security = inspectAiTextInput(parsed.data.message, "chat")
  if (!security.allowed) {
    res.status(422).json({
      blocked: true,
      category: security.category,
      incident_id: security.incidentId,
      message: security.publicMessage,
      error: security.publicMessage,
    })
    return
  }

  const safeHistory = (parsed.data.history ?? []).filter(
    (entry) => inspectAiTextInput(entry.content, "chat").allowed,
  )

  const response = await runAiShoppingChat(req.scope, {
    message: security.sanitized,
    history: safeHistory,
  })

  res.json(response)
}
