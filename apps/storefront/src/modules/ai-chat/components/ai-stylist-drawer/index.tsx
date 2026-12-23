"use client"

import { resolveColorHex } from "@lib/3d/garment-config"
import { LuxeAiLogoMark } from "../luxe-ai-mark"
import {
  addAiSelectionToBag,
  addMultipleAiSelectionsToBag,
  getAiBagSnapshot,
  removeAiBagItem,
  saveAiOrderDetails,
  sendAiChatMessage,
  submitAiTryOn,
  updateAiBagItemQuantity,
  type AiBagItem,
  type AiBagSnapshot,
  type AiRecommendedProduct,
} from "@lib/data/ai-chat"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import {
  ArrowRight,
  Camera,
  Check,
  ChevronDown,
  Minus,
  Plus,
  RotateCcw,
  Send,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Upload,
  X,
} from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { useParams, useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"

const DRAWER_EASE = [0.32, 0.72, 0, 1] as const
const UI_EASE = [0.23, 1, 0.32, 1] as const
const CHAT_STORAGE_KEY = "luxe_ai_stylist_session_v1"

function isLightHexColor(hex: string): boolean {
  const clean = hex.replace("#", "")
  if (clean.length !== 6) return false
  const r = Number.parseInt(clean.slice(0, 2), 16)
  const g = Number.parseInt(clean.slice(2, 4), 16)
  const b = Number.parseInt(clean.slice(4, 6), 16)
  return (r * 299 + g * 587 + b * 114) / 1000 > 205
}

export type AiCustomerDefaults = {
  first_name?: string
  last_name?: string
  email?: string
  phone?: string
  address_1?: string
  city?: string
}

type ChatMessage = {
  id: string
  role: "user" | "assistant" | "error"
  text: string
  mode?: "live_gemini" | "sandbox"
  products?: AiRecommendedProduct[]
  quickReplies?: string[]
  showOrderForm?: boolean
  tryOnProduct?: AiRecommendedProduct | null
}

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: "welcome",
    role: "assistant",
    mode: "sandbox",
    text: "Hi! I'm Luxe AI, your personal stylist. Tell me what silhouette, colour, size, or quantity you're looking for — I can add pieces directly to your bag, help preview fit, and prepare your delivery details before checkout.",
    quickReplies: [
      "Show seamless bras",
      "Show satin pajamas",
      "Try on a piece",
      "Fill order details",
    ],
  },
]

export default function AiStylistDrawer({
  initialBagCount = 0,
  initialBagSubtotalKes = 0,
  initialBagItems = [],
  initialCustomer,
  initialOpen = false,
}: {
  initialBagCount?: number
  initialBagSubtotalKes?: number
  initialBagItems?: AiBagItem[]
  initialCustomer?: AiCustomerDefaults
  initialOpen?: boolean
}) {
  const { countryCode } = useParams() as { countryCode?: string }
  const localeCountry = countryCode || "ke"
  const router = useRouter()
  const shouldReduceMotion = useReducedMotion()

  const [open, setOpen] = useState(initialOpen)
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES)
  const [inputValue, setInputValue] = useState("")
  const [sending, setSending] = useState(false)
  const [bagCount, setBagCount] = useState(initialBagCount)
  const [bagSubtotalKes, setBagSubtotalKes] = useState(initialBagSubtotalKes)
  const [bagItems, setBagItems] = useState<AiBagItem[]>(initialBagItems)
  const [bagTrayOpen, setBagTrayOpen] = useState(false)
  const [updatingBagLineId, setUpdatingBagLineId] = useState<string | null>(null)
  const [checkoutReadyUrl, setCheckoutReadyUrl] = useState<string | null>(null)
  const [activeMode, setActiveMode] = useState<"live_gemini" | "sandbox">(
    "sandbox"
  )
  const [hydratedStorage, setHydratedStorage] = useState(false)
  const [streamingState, setStreamingState] = useState<{
    id: string
    visibleLength: number
  } | null>(null)

  // Try-On modal state inside chat
  const [tryOnTarget, setTryOnTarget] = useState<{
    product: AiRecommendedProduct
    color: string | null
  } | null>(null)

  const scrollEndRef = useRef<HTMLDivElement | null>(null)
  const streamTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const msgCounterRef = useRef(0)
  const nextMessageId = (prefix: string) => {
    msgCounterRef.current += 1
    return `${prefix}_${msgCounterRef.current}`
  }

  const applyBagSnapshot = (snapshot: AiBagSnapshot) => {
    setBagCount(snapshot.itemCount)
    setBagSubtotalKes(snapshot.subtotalKes)
    setBagItems(snapshot.items)
  }

  useEffect(() => {
    setBagCount(initialBagCount)
    setBagSubtotalKes(initialBagSubtotalKes)
    setBagItems(initialBagItems)
  }, [initialBagCount, initialBagItems, initialBagSubtotalKes])

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(CHAT_STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as {
          messages?: ChatMessage[]
          checkoutReadyUrl?: string | null
          mode?: "live_gemini" | "sandbox"
        }
        if (Array.isArray(parsed.messages) && parsed.messages.length > 0) {
          setMessages(parsed.messages.slice(-30))
          msgCounterRef.current = parsed.messages.length
        }
        if (typeof parsed.checkoutReadyUrl === "string") {
          setCheckoutReadyUrl(parsed.checkoutReadyUrl)
        }
        if (parsed.mode === "live_gemini" || parsed.mode === "sandbox") {
          setActiveMode(parsed.mode)
        }
      }
    } catch {
      // Ignore sessionStorage errors in restricted browsing contexts
    } finally {
      setHydratedStorage(true)
    }
  }, [])

  useEffect(() => {
    if (!hydratedStorage) return
    try {
      window.sessionStorage.setItem(
        CHAT_STORAGE_KEY,
        JSON.stringify({
          messages: messages.slice(-30),
          checkoutReadyUrl,
          mode: activeMode,
        })
      )
    } catch {
      // Ignore quota errors
    }
  }, [activeMode, checkoutReadyUrl, hydratedStorage, messages])

  useEffect(() => {
    if (!open) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false)
      }
    }
    window.addEventListener("keydown", onKeyDown)

    void getAiBagSnapshot()
      .then((snap) => applyBagSnapshot(snap))
      .catch(() => {})

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener("keydown", onKeyDown)
    }
  }, [open])

  const scrollToBottom = () => {
    setTimeout(() => {
      scrollEndRef.current?.scrollIntoView({ behavior: "smooth" })
    }, 60)
  }

  const stopStreaming = () => {
    if (streamTimerRef.current) {
      clearInterval(streamTimerRef.current)
      streamTimerRef.current = null
    }
    setStreamingState(null)
  }

  useEffect(() => {
    return () => {
      if (streamTimerRef.current) {
        clearInterval(streamTimerRef.current)
      }
    }
  }, [])

  const startStreamingReply = (msgId: string, fullText: string) => {
    if (streamTimerRef.current) {
      clearInterval(streamTimerRef.current)
      streamTimerRef.current = null
    }
    if (shouldReduceMotion || !fullText) {
      setStreamingState(null)
      return
    }

    let cursor = Math.min(fullText.length, 6)
    setStreamingState({ id: msgId, visibleLength: cursor })
    const stepBase = Math.max(4, Math.ceil(fullText.length / 42))

    streamTimerRef.current = setInterval(() => {
      cursor = Math.min(fullText.length, cursor + stepBase)
      while (
        cursor < fullText.length &&
        fullText[cursor] !== " " &&
        cursor < fullText.length &&
        cursor % stepBase !== 0
      ) {
        cursor += 1
      }
      if (cursor >= fullText.length) {
        if (streamTimerRef.current) {
          clearInterval(streamTimerRef.current)
          streamTimerRef.current = null
        }
        setStreamingState(null)
        scrollToBottom()
        return
      }
      setStreamingState({ id: msgId, visibleLength: cursor })
      scrollEndRef.current?.scrollIntoView({ behavior: "auto" })
    }, 22)
  }

  const handleResetChat = () => {
    stopStreaming()
    setMessages(INITIAL_MESSAGES)
    setCheckoutReadyUrl(null)
    setTryOnTarget(null)
    setBagTrayOpen(false)
    msgCounterRef.current = 0
    try {
      window.sessionStorage.removeItem(CHAT_STORAGE_KEY)
    } catch {
      // Ignore storage errors
    }
  }

  const handleUpdateQty = async (lineId: string, nextQty: number) => {
    if (updatingBagLineId) return
    setUpdatingBagLineId(lineId)
    const res = await updateAiBagItemQuantity({ lineId, quantity: nextQty })
    setUpdatingBagLineId(null)
    if (res.ok) {
      applyBagSnapshot(res)
      router.refresh()
    }
  }

  const handleRemoveItem = async (lineId: string) => {
    if (updatingBagLineId) return
    setUpdatingBagLineId(lineId)
    const res = await removeAiBagItem(lineId)
    setUpdatingBagLineId(null)
    if (res.ok) {
      applyBagSnapshot(res)
      router.refresh()
    }
  }

  const handleSend = async (overrideText?: string) => {
    const trimmed = (overrideText ?? inputValue).trim()
    if (!trimmed || sending) return

    if (!overrideText) setInputValue("")

    const userMsg: ChatMessage = {
      id: nextMessageId("u"),
      role: "user",
      text: trimmed,
    }
    const historyPayload = messages
      .filter((m) => m.role === "user" || m.role === "assistant")
      .slice(-6)
      .map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.text,
      }))

    setMessages((prev) => [...prev, userMsg])
    setSending(true)
    scrollToBottom()

    const result = await sendAiChatMessage({
      message: trimmed,
      history: historyPayload,
    })

    setSending(false)

    if (!result.ok) {
      setMessages((prev) => [
        ...prev,
        {
          id: nextMessageId("e"),
          role: "error",
          text: result.error,
          quickReplies: ["Show seamless bras", "Show lace sets"],
        },
      ])
      scrollToBottom()
      return
    }

    setActiveMode(result.mode)

    const aiMsg: ChatMessage = {
      id: nextMessageId("a"),
      role: "assistant",
      mode: result.mode,
      text: result.reply,
      products: result.products,
      quickReplies: result.quick_replies,
      showOrderForm: result.suggested_action === "open_order_details",
    }

    setMessages((prev) => [...prev, aiMsg])
    startStreamingReply(aiMsg.id, aiMsg.text)
    if (
      result.suggested_action === "open_tryon" &&
      result.products.length > 0
    ) {
      setTryOnTarget({
        product: result.products[0],
        color: result.products[0].suggested_color ?? result.products[0].colors[0] ?? null,
      })
    }
    scrollToBottom()
  }

  return (
    <>
      <motion.button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open Luxe AI shopping stylist"
        data-testid="ai-stylist-fab"
        whileHover={shouldReduceMotion ? undefined : { scale: 1.03 }}
        whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
        transition={{ duration: 0.16, ease: UI_EASE }}
        className="fixed bottom-[calc(var(--dock-height)+var(--safe-bottom)+72px)] right-4 z-40 flex h-12 items-center gap-2 rounded-pill border border-[#E5C29F]/40 bg-[#140E0C] px-3.5 text-[#F7EFE6] shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C29F] md:bottom-6 md:right-[156px]"
      >
        <span className="flex size-7 items-center justify-center rounded-full bg-[#E5C29F] text-[#140E0C]">
          <LuxeAiLogoMark size={18} mode="static" />
        </span>
        <span className="text-[12.5px] font-medium whitespace-nowrap">
          Luxe AI
        </span>
        {bagCount > 0 ? (
          <span className="flex min-w-[20px] items-center justify-center rounded-pill bg-[#E5C29F] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-[#140E0C]">
            {bagCount}
          </span>
        ) : null}
      </motion.button>

      <AnimatePresence>
        {open ? (
          <div
            key="ai-stylist-dialog"
            className="fixed inset-0 z-[70] flex justify-end"
            role="dialog"
            aria-modal="true"
            aria-label="Luxe AI Shopping Assistant"
            data-testid="ai-stylist-drawer"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.2 }}
              className="fixed inset-0 bg-black/55 backdrop-blur-sm"
              onClick={() => setOpen(false)}
            />

            <motion.aside
              initial={shouldReduceMotion ? { opacity: 0 } : { x: "100%" }}
              animate={shouldReduceMotion ? { opacity: 1 } : { x: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { x: "100%" }}
              transition={{
                duration: shouldReduceMotion ? 0.12 : 0.28,
                ease: DRAWER_EASE,
              }}
              className="relative z-10 flex h-dvh w-full max-w-[460px] flex-col bg-canvas text-ink shadow-2xl"
            >
              {/* Header */}
              <header className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#140E0C] px-4 py-3.5 text-[#F7EFE6] sm:px-5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="flex size-7 items-center justify-center rounded-full border border-[#E5C29F]/35 bg-[#E5C29F]/15 text-[#E5C29F]">
                      <LuxeAiLogoMark size={18} mode="static" />
                    </span>
                    <h2 className="font-serif text-[20px] font-normal leading-6">
                      Luxe AI
                    </h2>
                    <span className="rounded-pill border border-[#E5C29F]/35 bg-[#E5C29F]/15 px-2 py-0.5 text-[10px] font-medium text-[#E5C29F]">
                      {activeMode === "live_gemini" ? "Gemini" : "Sandbox"}
                    </span>
                  </div>
                  <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#B6A79A]">
                    <ShieldCheck
                      size={12}
                      className="text-[#E5C29F]"
                      aria-hidden="true"
                    />
                    <span>18+ filtered · Live bag &amp; discreet checkout prep</span>
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleResetChat}
                    aria-label="Reset conversation"
                    title="Start new chat"
                    data-testid="ai-chat-reset"
                    className="flex size-9 items-center justify-center rounded-pill border border-white/15 bg-white/5 text-[#F7EFE6] transition-transform hover:bg-white/15 active:scale-95"
                  >
                    <RotateCcw size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close Luxe AI"
                    data-testid="ai-stylist-close"
                    className="flex size-9 items-center justify-center rounded-pill border border-white/15 bg-white/5 text-[#F7EFE6] transition-transform hover:bg-white/15 active:scale-95"
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </div>
              </header>

              {/* Bag + Checkout handoff bar */}
              <div className="border-b border-line bg-surface">
                <div className="flex items-center justify-between gap-2 px-4 py-2.5 text-[12px]">
                  <button
                    type="button"
                    onClick={() => setBagTrayOpen((prev) => !prev)}
                    aria-expanded={bagTrayOpen}
                    data-testid="ai-bag-toggle"
                    className="inline-flex items-center gap-1.5 rounded-pill px-2 py-1 font-medium text-ink transition-colors hover:bg-elevated"
                  >
                    <ShoppingBag size={14} aria-hidden="true" />
                    <span data-testid="ai-bag-count">
                      {bagCount} {bagCount === 1 ? "piece" : "pieces"} in bag
                    </span>
                    <ChevronDown
                      size={13}
                      aria-hidden="true"
                      className={`transition-transform duration-200 ${bagTrayOpen ? "rotate-180" : ""}`}
                    />
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setMessages((prev) => [
                          ...prev,
                          {
                            id: nextMessageId("od"),
                            role: "assistant",
                            text: "Confirm your delivery details below so we can hand you off straight to checkout.",
                            showOrderForm: true,
                          },
                        ])
                        scrollToBottom()
                      }}
                      className="rounded-pill border border-line bg-canvas px-3 py-1 text-[11px] font-medium text-ink transition-transform hover:bg-elevated active:scale-[0.97]"
                    >
                      Order details
                    </button>
                    {bagCount > 0 || checkoutReadyUrl ? (
                      <LocalizedClientLink
                        href="/checkout?step=delivery"
                        onClick={() => setOpen(false)}
                        data-testid="ai-top-checkout-link"
                        className="inline-flex items-center gap-1 rounded-pill bg-ink px-3 py-1 text-[11px] font-medium text-surface transition-opacity hover:opacity-90"
                      >
                        <span>Checkout</span>
                        <ArrowRight size={12} aria-hidden="true" />
                      </LocalizedClientLink>
                    ) : null}
                  </div>
                </div>

                {/* Expandable live bag tray */}
                <AnimatePresence initial={false}>
                  {bagTrayOpen ? (
                    <motion.div
                      key="ai-bag-tray"
                      initial={
                        shouldReduceMotion
                          ? { opacity: 0 }
                          : { height: 0, opacity: 0 }
                      }
                      animate={
                        shouldReduceMotion
                          ? { opacity: 1 }
                          : { height: "auto", opacity: 1 }
                      }
                      exit={
                        shouldReduceMotion
                          ? { opacity: 0 }
                          : { height: 0, opacity: 0 }
                      }
                      transition={{ duration: 0.22, ease: UI_EASE }}
                      className="overflow-hidden border-t border-line bg-canvas"
                      data-testid="ai-bag-tray"
                    >
                      <div className="max-h-56 space-y-2 overflow-y-auto px-4 py-3">
                        {bagItems.length === 0 ? (
                          <p className="text-[12px] text-ink-muted">
                            Your bag is currently empty. Ask me to show pieces
                            below or add one directly from a card.
                          </p>
                        ) : (
                          bagItems.map((item) => {
                            const busy = updatingBagLineId === item.id
                            return (
                              <div
                                key={item.id}
                                className="flex items-center gap-2.5 rounded-tile border border-line bg-surface p-2"
                                data-testid={`ai-bag-item-${item.id}`}
                              >
                                {item.thumbnail ? (
                                  <img
                                    src={item.thumbnail}
                                    alt={item.title}
                                    className="h-12 w-10 shrink-0 rounded-sm bg-canvas object-cover"
                                  />
                                ) : null}
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-[12px] font-medium text-ink">
                                    {item.title}
                                  </p>
                                  <p className="truncate text-[11px] text-ink-muted">
                                    {item.variant_title ? `${item.variant_title} · ` : ""}
                                    KES{" "}
                                    {Math.round(item.total).toLocaleString(
                                      "en-KE"
                                    )}
                                  </p>
                                </div>
                                <div className="flex shrink-0 items-center gap-1 rounded-pill border border-line bg-canvas px-1 py-0.5">
                                  <button
                                    type="button"
                                    disabled={busy}
                                    aria-label={`Decrease quantity of ${item.title}`}
                                    onClick={() =>
                                      void handleUpdateQty(
                                        item.id,
                                        item.quantity - 1
                                      )
                                    }
                                    className="flex size-5 items-center justify-center rounded-pill text-ink hover:bg-surface disabled:opacity-40"
                                  >
                                    <Minus size={11} />
                                  </button>
                                  <span className="min-w-[16px] text-center text-[11px] font-semibold tabular-nums">
                                    {item.quantity}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    aria-label={`Increase quantity of ${item.title}`}
                                    onClick={() =>
                                      void handleUpdateQty(
                                        item.id,
                                        item.quantity + 1
                                      )
                                    }
                                    className="flex size-5 items-center justify-center rounded-pill text-ink hover:bg-surface disabled:opacity-40"
                                  >
                                    <Plus size={11} />
                                  </button>
                                </div>
                                <button
                                  type="button"
                                  disabled={busy}
                                  aria-label={`Remove ${item.title} from bag`}
                                  onClick={() => void handleRemoveItem(item.id)}
                                  className="flex size-7 shrink-0 items-center justify-center rounded-pill text-ink-muted transition-colors hover:bg-danger/10 hover:text-danger disabled:opacity-40"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            )
                          })
                        )}

                        {bagItems.length > 0 ? (
                          <div className="flex items-center justify-between border-t border-line pt-2 text-[12px]">
                            <span className="font-medium text-ink-muted">
                              Subtotal:{" "}
                              <strong className="tabular-nums text-ink">
                                KES{" "}
                                {Math.round(bagSubtotalKes).toLocaleString(
                                  "en-KE"
                                )}
                              </strong>
                            </span>
                            <LocalizedClientLink
                              href="/checkout?step=delivery"
                              onClick={() => setOpen(false)}
                              className="inline-flex items-center gap-1 font-medium text-ink underline underline-offset-2"
                            >
                              <span>Proceed to checkout</span>
                              <ArrowRight size={12} aria-hidden="true" />
                            </LocalizedClientLink>
                          </div>
                        ) : null}
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>

              {/* Conversation Stream */}
              <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
                {messages.map((msg) => {
                  const isStreamingThis = streamingState?.id === msg.id
                  const displayText = isStreamingThis
                    ? msg.text.slice(0, streamingState.visibleLength)
                    : msg.text

                  return (
                    <motion.div
                      key={msg.id}
                      initial={
                        shouldReduceMotion
                          ? false
                          : { opacity: 0, y: 10, scale: 0.985 }
                      }
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ duration: 0.22, ease: UI_EASE }}
                      className={
                        msg.role === "user"
                          ? "flex justify-end"
                          : "flex flex-col items-start gap-2.5"
                      }
                    >
                      <div
                        className={
                          msg.role === "user"
                            ? "max-w-[85%] rounded-card rounded-br-sm bg-ink px-4 py-2.5 text-[13px] leading-[19px] text-surface"
                            : msg.role === "error"
                              ? "w-full rounded-tile border border-danger/30 bg-danger/5 px-4 py-3 text-[13px] leading-[19px] text-danger"
                              : "max-w-[95%] rounded-card rounded-bl-sm border border-line bg-surface px-4 py-3 text-[13px] leading-[19px] text-ink shadow-sm"
                        }
                        data-testid={
                          msg.role === "error"
                            ? "ai-security-error"
                            : msg.role === "assistant"
                              ? "ai-assistant-message"
                              : "ai-user-message"
                        }
                      >
                        <span>{displayText}</span>
                        {isStreamingThis ? (
                          <LuxeAiLogoMark
                            size={13}
                            mode="draw-loop"
                            className="ml-1.5 inline-block align-text-bottom text-ink/75"
                          />
                        ) : null}
                      </div>

                      {/* Interactive Product Cards inside chat */}
                      {!isStreamingThis &&
                      msg.products &&
                      msg.products.length > 0 ? (
                        <div className="w-full space-y-2.5">
                          {msg.products.map((product, idx) => (
                            <motion.div
                              key={`${msg.id}_${product.id}`}
                              initial={
                                shouldReduceMotion
                                  ? false
                                  : { opacity: 0, y: 10, scale: 0.985 }
                              }
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              transition={{
                                duration: 0.24,
                                delay: shouldReduceMotion ? 0 : idx * 0.06,
                                ease: UI_EASE,
                              }}
                            >
                              <AiProductCard
                                countryCode={localeCountry}
                                product={product}
                                onAddedToBag={(snapshot) => {
                                  applyBagSnapshot(snapshot)
                                  router.refresh()
                                }}
                                onOpenTryOn={(color) => {
                                  setTryOnTarget({ product, color })
                                  scrollToBottom()
                                }}
                              />
                            </motion.div>
                          ))}
                          {msg.products.length >= 2 ? (
                            <AiAddAllButton
                              countryCode={localeCountry}
                              products={msg.products}
                              onAddedToBag={(snapshot) => {
                                applyBagSnapshot(snapshot)
                                router.refresh()
                              }}
                            />
                          ) : null}
                        </div>
                      ) : null}

                      {/* In-chat Order Details Confirmation Form */}
                      {!isStreamingThis && msg.showOrderForm ? (
                        <AiOrderDetailsCard
                          countryCode={localeCountry}
                          initialCustomer={initialCustomer}
                          onSaved={(url) => {
                            setCheckoutReadyUrl(url)
                            scrollToBottom()
                          }}
                        />
                      ) : null}

                      {/* Quick reply pills */}
                      {!isStreamingThis &&
                      msg.quickReplies &&
                      msg.quickReplies.length > 0 ? (
                        <motion.div
                          initial={
                            shouldReduceMotion ? false : { opacity: 0, y: 4 }
                          }
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.18, ease: UI_EASE }}
                          className="flex flex-wrap gap-1.5"
                        >
                          {msg.quickReplies.map((qr) => (
                            <button
                              key={qr}
                              type="button"
                              onClick={() => void handleSend(qr)}
                              className="rounded-pill border border-line bg-surface px-3 py-1 text-[11px] font-medium text-ink transition-all hover:bg-elevated active:scale-[0.97]"
                            >
                              {qr}
                            </button>
                          ))}
                        </motion.div>
                      ) : null}
                    </motion.div>
                  )
                })}

                {tryOnTarget ? (
                  <AiTryOnCard
                    key={`${tryOnTarget.product.id}_${tryOnTarget.color ?? ""}`}
                    product={tryOnTarget.product}
                    initialColor={tryOnTarget.color}
                    shouldReduceMotion={Boolean(shouldReduceMotion)}
                    onClose={() => setTryOnTarget(null)}
                  />
                ) : null}

                {checkoutReadyUrl ? (
                  <motion.div
                    initial={
                      shouldReduceMotion ? false : { opacity: 0, y: 8 }
                    }
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, ease: UI_EASE }}
                    className="rounded-card border border-emerald-200 bg-emerald-50 p-4 text-ink"
                    data-testid="ai-checkout-handoff-card"
                  >
                    <p className="text-[13px] font-semibold">
                      Order details saved cleanly!
                    </p>
                    <p className="mt-0.5 text-[12px] text-ink-muted">
                      Payment &amp; final order confirmation happen securely on
                      the checkout page.
                    </p>
                    <LocalizedClientLink
                      href="/checkout?step=delivery"
                      onClick={() => setOpen(false)}
                      data-testid="ai-continue-checkout-link"
                      className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-pill bg-ink px-4 text-[13px] font-medium text-surface transition-opacity hover:opacity-90"
                    >
                      <span>Continue to Checkout</span>
                      <ArrowRight size={15} aria-hidden="true" />
                    </LocalizedClientLink>
                  </motion.div>
                ) : null}

                {sending ? (
                  <div
                    className="inline-flex items-center gap-2 rounded-pill border border-line bg-surface px-3.5 py-2 text-[12px] text-ink-muted"
                    data-testid="ai-thinking-indicator"
                  >
                    <LuxeAiLogoMark
                      size={18}
                      mode="draw-loop"
                      className="text-ink"
                    />
                    <span>Luxe AI is styling your reply…</span>
                  </div>
                ) : null}

                <div ref={scrollEndRef} />
              </div>

              {/* Composer */}
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void handleSend()
                }}
                className="border-t border-line bg-surface p-3 sm:p-4"
              >
                <div className="flex items-center gap-2 rounded-pill border border-line bg-canvas px-3 py-1.5 focus-within:border-ink">
                  <input
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    placeholder="Ask Luxe AI for a style, colour, size, or qty..."
                    aria-label="Ask Luxe AI"
                    data-testid="ai-chat-input"
                    className="h-9 min-w-0 flex-1 bg-transparent px-1 text-[13px] text-ink outline-none placeholder:text-ink-muted"
                  />
                  <button
                    type="submit"
                    disabled={sending || !inputValue.trim()}
                    aria-label="Send message"
                    data-testid="ai-chat-send"
                    className="flex size-9 shrink-0 items-center justify-center rounded-pill bg-ink text-surface transition-all hover:opacity-90 active:scale-95 disabled:opacity-40"
                  >
                    <Send size={15} aria-hidden="true" />
                  </button>
                </div>
              </form>
            </motion.aside>
          </div>
        ) : null}
      </AnimatePresence>
    </>
  )
}

function AiAddAllButton({
  countryCode,
  products,
  onAddedToBag,
}: {
  countryCode: string
  products: AiRecommendedProduct[]
  onAddedToBag: (snapshot: AiBagSnapshot) => void
}) {
  const [addingAll, setAddingAll] = useState(false)
  const [addedAllMsg, setAddedAllMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const resolvedItems = products
    .map((product) => {
      const color = product.suggested_color ?? product.colors[0] ?? null
      const size = product.suggested_size ?? product.sizes[0] ?? null
      const variant =
        product.variants.find((v) => {
          const cOk = !color || v.color === color
          const sOk = !size || v.size === size
          return cOk && sOk && v.in_stock !== false
        }) ??
        product.variants.find((v) => v.in_stock !== false) ??
        product.variants[0]

      if (!variant || variant.in_stock === false) return null
      return {
        variantId: variant.id,
        quantity: product.suggested_quantity || 1,
        unitPrice: variant.price_kes ?? product.min_price_kes ?? 0,
      }
    })
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))

  if (resolvedItems.length < 2) return null

  const totalPieces = resolvedItems.reduce((sum, item) => sum + item.quantity, 0)
  const totalKes = resolvedItems.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  )

  const handleAddAll = async () => {
    if (addingAll) return
    setAddingAll(true)
    setErrorMsg(null)
    setAddedAllMsg(null)
    const res = await addMultipleAiSelectionsToBag({
      countryCode,
      items: resolvedItems.map((i) => ({
        variantId: i.variantId,
        quantity: i.quantity,
      })),
    })
    setAddingAll(false)
    if (!res.ok) {
      setErrorMsg(res.error)
      return
    }
    setAddedAllMsg(`Added ${totalPieces} pieces to bag ✓`)
    onAddedToBag(res)
  }

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        disabled={addingAll}
        onClick={() => void handleAddAll()}
        data-testid="ai-add-all-to-bag"
        className="flex h-10 w-full items-center justify-center gap-2 rounded-pill border border-ink bg-ink/5 px-4 text-[12px] font-semibold text-ink transition-all hover:bg-ink hover:text-surface active:scale-[0.98] disabled:opacity-50"
      >
        <ShoppingBag size={14} aria-hidden="true" />
        <span>
          {addingAll
            ? `Adding ${totalPieces} pieces…`
            : `Add all ${totalPieces} matched pieces · KES ${totalKes.toLocaleString("en-KE")}`}
        </span>
      </button>
      {addedAllMsg ? (
        <p
          className="text-center text-[11px] font-medium text-emerald-700"
          data-testid="ai-added-all-badge"
        >
          {addedAllMsg}
        </p>
      ) : null}
      {errorMsg ? (
        <p className="text-center text-[11px] text-danger">{errorMsg}</p>
      ) : null}
    </div>
  )
}

function AiProductCard({
  countryCode,
  product,
  onAddedToBag,
  onOpenTryOn,
}: {
  countryCode: string
  product: AiRecommendedProduct
  onAddedToBag: (snapshot: AiBagSnapshot) => void
  onOpenTryOn: (color: string | null) => void
}) {
  const [selectedColor, setSelectedColor] = useState<string | null>(
    product.suggested_color ?? product.colors[0] ?? null
  )
  const [selectedSize, setSelectedSize] = useState<string | null>(
    product.suggested_size ?? product.sizes[0] ?? null
  )
  const [quantity, setQuantity] = useState<number>(
    product.suggested_quantity || 1
  )
  const [adding, setAdding] = useState(false)
  const [addedMsg, setAddedMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const matchedVariant =
    product.variants.find((v) => {
      const colorOk = !selectedColor || v.color === selectedColor
      const sizeOk = !selectedSize || v.size === selectedSize
      return colorOk && sizeOk && v.in_stock !== false
    }) ??
    product.variants.find((v) => {
      const colorOk = !selectedColor || v.color === selectedColor
      const sizeOk = !selectedSize || v.size === selectedSize
      return colorOk && sizeOk
    }) ??
    product.variants.find((v) => v.in_stock !== false) ??
    product.variants[0]

  const isOutOfStock = matchedVariant?.in_stock === false

  const price = matchedVariant?.price_kes ?? product.min_price_kes

  const handleAdd = async () => {
    if (!matchedVariant?.id || adding) return
    setAdding(true)
    setErrorMsg(null)
    setAddedMsg(null)
    const res = await addAiSelectionToBag({
      variantId: matchedVariant.id,
      quantity,
      countryCode,
    })
    setAdding(false)
    if (!res.ok) {
      setErrorMsg(res.error)
      return
    }
    setAddedMsg(
      `Added ${quantity} × ${product.title}${selectedColor ? ` (${selectedColor}` : ""}${selectedSize ? `${selectedColor ? ", " : " ("}${selectedSize})` : selectedColor ? ")" : ""}`
    )
    onAddedToBag(res)
  }

  return (
    <div
      className="rounded-card border border-line bg-surface p-3.5 shadow-sm"
      data-testid={`ai-product-card-${product.handle}`}
    >
      <div className="flex gap-3">
        {product.thumbnail ? (
          <img
            src={product.thumbnail}
            alt={product.title}
            className="h-20 w-16 shrink-0 rounded-tile bg-canvas object-cover"
          />
        ) : null}
        <div className="min-w-0 flex-1">
          <p className="line-clamp-1 font-serif text-[16px] font-normal text-ink">
            {product.title}
          </p>
          {typeof price === "number" ? (
            <p className="mt-0.5 text-[13px] font-semibold tabular-nums text-ink">
              KES {(price * quantity).toLocaleString("en-KE")}
            </p>
          ) : null}
          <LocalizedClientLink
            href={`/products/${product.handle}`}
            className="mt-0.5 inline-block text-[11px] text-ink-muted underline underline-offset-2 hover:text-ink"
          >
            View full piece
          </LocalizedClientLink>
        </div>
      </div>

      {/* Color selector */}
      {product.colors.length > 0 ? (
        <div className="mt-3">
          <span className="block text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
            Colour: <strong className="text-ink">{selectedColor}</strong>
          </span>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {product.colors.map((c) => {
              const swatchHex = resolveColorHex(c)
              const active = selectedColor === c
              const lightHex = isLightHexColor(swatchHex)
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setSelectedColor(c)}
                  className={
                    active
                      ? "inline-flex items-center gap-1.5 rounded-pill bg-ink px-2.5 py-1 text-[11px] font-medium text-surface ring-1 ring-ink/30 transition-transform active:scale-[0.97]"
                      : "inline-flex items-center gap-1.5 rounded-pill border border-line bg-canvas px-2.5 py-1 text-[11px] font-medium text-ink transition-all hover:bg-elevated active:scale-[0.97]"
                  }
                >
                  <span
                    className={`flex size-4 shrink-0 items-center justify-center rounded-full ring-1 ${
                      lightHex
                        ? "bg-[#2B201A] ring-white/25"
                        : "bg-white/95 ring-black/10"
                    }`}
                    aria-hidden="true"
                  >
                    <LuxeAiLogoMark
                      key={active ? `${c}-active` : `${c}-idle`}
                      size={12}
                      color={swatchHex}
                      mode={active ? "draw-once" : "static"}
                    />
                  </span>
                  <span>{c}</span>
                </button>
              )
            })}
          </div>
        </div>
      ) : null}

      {/* Size + Qty row */}
      <div className="mt-2.5 flex flex-wrap items-end justify-between gap-2">
        {product.sizes.length > 0 ? (
          <div>
            <span className="block text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
              Size
            </span>
            <div className="mt-1 flex flex-wrap gap-1">
              {product.sizes.map((s) => {
                const variantForSize = product.variants.find(
                  (v) =>
                    (!selectedColor || v.color === selectedColor) &&
                    v.size === s
                )
                const sizeOut = variantForSize?.in_stock === false
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSelectedSize(s)}
                    className={
                      selectedSize === s
                        ? "rounded-tile bg-ink px-2 py-1 text-[11px] font-medium text-surface transition-transform active:scale-[0.97]"
                        : sizeOut
                          ? "rounded-tile border border-line bg-canvas/50 px-2 py-1 text-[11px] font-medium text-ink-muted line-through opacity-60 transition-all hover:bg-elevated"
                          : "rounded-tile border border-line bg-canvas px-2 py-1 text-[11px] font-medium text-ink transition-all hover:bg-elevated active:scale-[0.97]"
                    }
                  >
                    {s}
                  </button>
                )
              })}
            </div>
          </div>
        ) : null}

        <div className="flex items-center gap-1 rounded-pill border border-line bg-canvas px-1.5 py-0.5">
          <button
            type="button"
            aria-label="Decrease quantity"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            className="flex size-6 items-center justify-center rounded-pill text-ink hover:bg-surface"
          >
            <Minus size={12} />
          </button>
          <span className="min-w-[18px] text-center text-[12px] font-semibold tabular-nums">
            {quantity}
          </span>
          <button
            type="button"
            aria-label="Increase quantity"
            onClick={() => setQuantity((q) => Math.min(10, q + 1))}
            className="flex size-6 items-center justify-center rounded-pill text-ink hover:bg-surface"
          >
            <Plus size={12} />
          </button>
        </div>
      </div>

      {errorMsg ? (
        <p className="mt-2 text-[11px] text-danger">{errorMsg}</p>
      ) : null}
      {addedMsg ? (
        <p
          className="mt-2 flex items-center gap-1 text-[11px] font-medium text-emerald-700"
          data-testid="ai-added-badge"
        >
          <Check size={13} />
          <span>{addedMsg}</span>
        </p>
      ) : null}

      <div className="mt-3 flex gap-2">
        <button
          type="button"
          disabled={adding || !matchedVariant || isOutOfStock}
          onClick={() => void handleAdd()}
          data-testid="ai-add-to-bag"
          className="flex h-9 flex-1 items-center justify-center rounded-pill bg-ink px-3 text-[12px] font-medium text-surface transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {isOutOfStock ? "Out of stock" : adding ? "Adding…" : "Add to bag"}
        </button>
        <button
          type="button"
          onClick={() => onOpenTryOn(selectedColor)}
          className="flex h-9 items-center justify-center gap-1 rounded-pill border border-line bg-canvas px-3 text-[11px] font-medium text-ink transition-colors hover:bg-elevated"
        >
          <Camera size={13} aria-hidden="true" />
          <span>Try on</span>
        </button>
      </div>
    </div>
  )
}

function AiOrderDetailsCard({
  countryCode,
  initialCustomer,
  onSaved,
}: {
  countryCode: string
  initialCustomer?: AiCustomerDefaults
  onSaved: (checkoutUrl: string) => void
}) {
  const [firstName, setFirstName] = useState(initialCustomer?.first_name ?? "")
  const [lastName, setLastName] = useState(initialCustomer?.last_name ?? "")
  const [email, setEmail] = useState(initialCustomer?.email ?? "")
  const [phone, setPhone] = useState(initialCustomer?.phone ?? "")
  const [address1, setAddress1] = useState(initialCustomer?.address_1 ?? "")
  const [city, setCity] = useState(initialCustomer?.city || "Nairobi")
  const [note, setNote] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    const res = await saveAiOrderDetails({
      countryCode,
      first_name: firstName,
      last_name: lastName,
      email,
      phone,
      address_1: address1,
      city,
      delivery_note: note,
    })
    setSaving(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    setSaved(true)
    onSaved(res.checkoutUrl)
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      data-testid="ai-order-details-form"
      className="w-full space-y-2.5 rounded-card border border-line bg-surface p-4 shadow-sm"
    >
      <p className="font-serif text-[17px] font-normal text-ink">
        Delivery details (pre-checkout)
      </p>
      <div className="grid grid-cols-2 gap-2">
        <input
          required
          placeholder="First name"
          value={firstName}
          onChange={(e) => setFirstName(e.target.value)}
          data-testid="ai-od-first-name"
          className="h-9 rounded-tile border border-line bg-canvas px-3 text-[12px] text-ink"
        />
        <input
          required
          placeholder="Last name"
          value={lastName}
          onChange={(e) => setLastName(e.target.value)}
          data-testid="ai-od-last-name"
          className="h-9 rounded-tile border border-line bg-canvas px-3 text-[12px] text-ink"
        />
      </div>
      <input
        required
        type="email"
        placeholder="Email address"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        data-testid="ai-od-email"
        className="h-9 w-full rounded-tile border border-line bg-canvas px-3 text-[12px] text-ink"
      />
      <input
        required
        type="tel"
        placeholder="Kenya phone (+2547...)"
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        data-testid="ai-od-phone"
        className="h-9 w-full rounded-tile border border-line bg-canvas px-3 text-[12px] text-ink"
      />
      <div className="grid grid-cols-2 gap-2">
        <input
          required
          placeholder="Street / Estate"
          value={address1}
          onChange={(e) => setAddress1(e.target.value)}
          data-testid="ai-od-address"
          className="h-9 rounded-tile border border-line bg-canvas px-3 text-[12px] text-ink"
        />
        <input
          required
          placeholder="City / Town"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          data-testid="ai-od-city"
          className="h-9 rounded-tile border border-line bg-canvas px-3 text-[12px] text-ink"
        />
      </div>
      <input
        placeholder="Discreet delivery note (optional)"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        className="h-9 w-full rounded-tile border border-line bg-canvas px-3 text-[12px] text-ink"
      />
      {error ? <p className="text-[11px] text-danger">{error}</p> : null}
      <button
        type="submit"
        disabled={saving}
        data-testid="ai-od-confirm"
        className="h-10 w-full rounded-pill bg-ink text-[12px] font-medium text-surface transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        {saving
          ? "Saving details…"
          : saved
            ? "Details confirmed ✓"
            : "Confirm order details"}
      </button>
    </form>
  )
}

const ALLOWED_TRYON_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
])
const MAX_TRYON_BYTES = 6 * 1024 * 1024

function AiTryOnCard({
  product,
  initialColor,
  shouldReduceMotion,
  onClose,
}: {
  product: AiRecommendedProduct
  initialColor: string | null
  shouldReduceMotion: boolean
  onClose: () => void
}) {
  const [activeColor, setActiveColor] = useState<string | null>(
    initialColor ?? product.colors[0] ?? null
  )
  const [consent, setConsent] = useState(false)
  const [dragActive, setDragActive] = useState(false)
  const [selectedFile, setSelectedFile] = useState<{
    base64: string
    mimeType: string
    name: string
    sizeKb: number
  } | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [resultMode, setResultMode] = useState<
    "live_provider" | "sandbox" | null
  >(null)
  const [resultMsg, setResultMsg] = useState<string | null>(null)
  const [retentionNote, setRetentionNote] = useState<string | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const readTryOnFile = (file: File | undefined) => {
    if (!file) return
    const mime = (file.type || "").toLowerCase()
    if (!ALLOWED_TRYON_MIMES.has(mime)) {
      setError("Please upload a JPEG, PNG, or WebP photo.")
      return
    }
    if (file.size > MAX_TRYON_BYTES) {
      setError("Photo exceeds the 6 MB upload limit. Please pick a smaller file.")
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : ""
      setSelectedFile({
        base64: dataUrl,
        mimeType: mime,
        name: file.name,
        sizeKb: Math.max(1, Math.round(file.size / 1024)),
      })
      setResultMsg(null)
      setPreviewUrl(null)
      setResultMode(null)
      setError(null)
    }
    reader.readAsDataURL(file)
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    readTryOnFile(e.target.files?.[0])
    e.target.value = ""
  }

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    readTryOnFile(e.dataTransfer.files?.[0])
  }

  const handleClearFile = () => {
    setSelectedFile(null)
    setResultMsg(null)
    setPreviewUrl(null)
    setResultMode(null)
    setRetentionNote(null)
    setError(null)
  }

  const handleRunTryOn = async () => {
    if (!selectedFile) {
      setError("Choose a JPEG, PNG, or WebP photo first.")
      return
    }
    setSubmitting(true)
    setError(null)
    const res = await submitAiTryOn({
      product_id: product.id,
      color: activeColor,
      image_base64: selectedFile.base64,
      mime_type: selectedFile.mimeType,
      adult_self_consent: consent,
    })
    setSubmitting(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    setResultMode(res.mode)
    setPreviewUrl(res.preview_url)
    setResultMsg(res.message)
    setRetentionNote(res.retention_policy)
  }

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 10, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.22, ease: UI_EASE }}
      className="w-full space-y-3 rounded-card border border-line bg-surface p-4 shadow-sm"
      data-testid="ai-tryon-panel"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Virtual Try-On · Security Filtered
          </p>
          <p className="font-serif text-[17px] font-normal text-ink">
            {product.title}
            {activeColor ? ` (${activeColor})` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close try-on panel"
          className="text-ink-muted hover:text-ink"
        >
          <X size={16} />
        </button>
      </div>

      {/* In-card colour switcher */}
      {product.colors.length > 0 ? (
        <div className="space-y-1.5" data-testid="ai-tryon-color-picker">
          <span className="block text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
            Preview colour: <strong className="text-ink">{activeColor}</strong>
          </span>
          <div className="flex flex-wrap gap-1.5">
            {product.colors.map((c) => {
              const active = activeColor === c
              const swatchHex = resolveColorHex(c)
              const lightHex = isLightHexColor(swatchHex)
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setActiveColor(c)
                    setResultMsg(null)
                    setPreviewUrl(null)
                    setResultMode(null)
                  }}
                  className={
                    active
                      ? "inline-flex items-center gap-1.5 rounded-pill bg-ink px-2.5 py-1 text-[11px] font-medium text-surface ring-1 ring-ink/30 transition-transform active:scale-[0.97]"
                      : "inline-flex items-center gap-1.5 rounded-pill border border-line bg-canvas px-2.5 py-1 text-[11px] font-medium text-ink transition-all hover:bg-elevated active:scale-[0.97]"
                  }
                >
                  <span
                    className={`flex size-4 shrink-0 items-center justify-center rounded-full ring-1 ${
                      lightHex
                        ? "bg-[#2B201A] ring-white/25"
                        : "bg-white/95 ring-black/10"
                    }`}
                    aria-hidden="true"
                  >
                    <LuxeAiLogoMark
                      key={active ? `tryon-${c}-active` : `tryon-${c}-idle`}
                      size={12}
                      color={swatchHex}
                      mode={active ? "draw-once" : "static"}
                    />
                  </span>
                  <span>{c}</span>
                </button>
              )
            })}
          </div>
        </div>
      ) : null}

      <label className="flex items-start gap-2 text-[12px] leading-[17px] text-ink-muted">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          data-testid="ai-tryon-consent"
          className="mt-0.5"
        />
        <span>
          I confirm I am 18+ and uploading only my own photo. Uploads are
          filtered before processing and discarded immediately.
        </span>
      </label>

      {/* Drag-and-drop upload zone OR local thumbnail preview */}
      {!selectedFile ? (
        <label
          onDragOver={(e) => {
            e.preventDefault()
            setDragActive(true)
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-tile border border-dashed px-4 py-5 text-center transition-colors ${
            dragActive
              ? "border-ink bg-elevated"
              : "border-line bg-canvas hover:border-ink/60"
          }`}
        >
          <Upload size={18} className="text-ink-muted" aria-hidden="true" />
          <span className="text-[12px] font-medium text-ink">
            Tap or drop a photo here
          </span>
          <span className="text-[11px] text-ink-muted">
            JPEG, PNG, or WebP · max 6 MB
          </span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            data-testid="ai-tryon-file"
            className="sr-only"
          />
        </label>
      ) : (
        <div
          className="flex items-center gap-3 rounded-tile border border-line bg-canvas p-2.5"
          data-testid="ai-tryon-local-preview"
        >
          <img
            src={selectedFile.base64}
            alt="Selected photo preview"
            className="h-14 w-12 shrink-0 rounded-sm object-cover"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12px] font-medium text-ink">
              {selectedFile.name}
            </p>
            <p className="text-[11px] text-ink-muted">
              {selectedFile.sizeKb} KB · Ready for 0s-retention scan
            </p>
          </div>
          <button
            type="button"
            onClick={handleClearFile}
            data-testid="ai-tryon-clear"
            className="shrink-0 rounded-pill border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-ink transition-colors hover:bg-elevated"
          >
            Remove
          </button>
        </div>
      )}

      {error ? (
        <p
          role="alert"
          className="rounded-tile border border-danger/30 bg-danger/5 px-3 py-2 text-[12px] text-danger"
          data-testid="ai-tryon-error"
        >
          {error}
        </p>
      ) : null}

      <button
        type="button"
        disabled={submitting}
        onClick={() => void handleRunTryOn()}
        data-testid="ai-tryon-submit"
        className="h-10 w-full rounded-pill bg-ink text-[12px] font-medium text-surface transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-50"
      >
        {submitting ? "Checking & previewing…" : "Generate fit preview"}
      </button>

      {submitting ? (
        <div
          className="space-y-2 rounded-tile border border-line bg-canvas p-3"
          data-testid="ai-tryon-loading"
        >
          <div className="h-32 w-full animate-pulse rounded-tile bg-elevated" />
          <p className="text-[11px] text-ink-muted">
            Checking 18+ security filter &amp; preparing fit preview…
          </p>
        </div>
      ) : null}

      {resultMsg ? (
        <div
          className="space-y-2 rounded-tile border border-line bg-canvas p-3"
          data-testid="ai-tryon-result"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-pill border border-line bg-surface px-2 py-0.5 text-[10px] font-medium text-ink-muted">
              {resultMode === "live_provider"
                ? "Live model"
                : "Sandbox preview"}
            </span>
            <button
              type="button"
              onClick={handleClearFile}
              className="text-[11px] font-medium text-ink underline underline-offset-2"
            >
              Try another photo
            </button>
          </div>
          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Virtual try-on preview"
              className="h-44 w-full rounded-tile object-cover"
            />
          ) : null}
          <p className="text-[12px] leading-[18px] text-ink">{resultMsg}</p>
          {retentionNote ? (
            <p className="text-[11px] font-medium text-emerald-700">
              {retentionNote}
            </p>
          ) : null}
        </div>
      ) : null}
    </motion.div>
  )
}
