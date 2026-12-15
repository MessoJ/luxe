"use client"
import { createTransferRequest } from "@lib/data/orders"
import { validateOrderId } from "@lib/util/form-validation"
import { CheckCircleMiniSolid, XCircleSolid } from "@medusajs/icons"
import ErrorMessage from "@modules/checkout/components/error-message"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import { Heading, IconButton, Input, Text, clx } from "@modules/common/components/ui"
import { useActionState, useState } from "react"

export default function TransferRequestForm() {
  const [showSuccess, setShowSuccess] = useState(false)
  const [clientError, setClientError] = useState<string | null>(null)

  const [state, formAction] = useActionState(
    async (
      previousState: Parameters<typeof createTransferRequest>[0],
      formData: FormData
    ) => {
      const result = await createTransferRequest(previousState, formData)
      if (result.success && result.order) {
        setShowSuccess(true)
      }
      return result
    },
    {
      success: false,
      error: null,
      order: null,
    }
  )

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    const formData = new FormData(event.currentTarget)
    const orderId = String(formData.get("order_id") ?? "")
    const validation = validateOrderId(orderId)
    if (validation) {
      event.preventDefault()
      setClientError(validation)
      return
    }
    setClientError(null)
  }

  return (
    <div className="flex w-full flex-col gap-y-4 rounded-card border border-line bg-canvas p-5">
      <div className="grid w-full items-center gap-x-8 gap-y-4 sm:grid-cols-2">
        <div className="flex flex-col gap-y-1">
          <Heading
            level="h3"
            className="font-serif text-[20px] font-normal leading-7 text-ink"
          >
            Order transfers
          </Heading>
          <p className="text-[13px] leading-[19px] text-ink-muted">
            Checked out as a guest earlier? Enter your order ID to link it to
            this account.
          </p>
        </div>
        <form
          action={formAction}
          onSubmit={handleSubmit}
          noValidate
          className="flex flex-col gap-y-2 sm:items-end"
        >
          <div className="flex w-full flex-col gap-y-2.5 sm:flex-row sm:items-center sm:gap-x-2">
            <Input
              className={clx(
                "h-10 w-full rounded-tile bg-surface",
                clientError && "border-danger focus:border-danger"
              )}
              name="order_id"
              aria-label="Order ID"
              aria-invalid={Boolean(clientError) || undefined}
              placeholder="Order ID (e.g. order_01...)"
              onChange={() => {
                if (clientError) setClientError(null)
              }}
            />
            <SubmitButton
              variant="secondary"
              size="small"
              className="h-10 shrink-0 whitespace-nowrap rounded-pill border border-line bg-surface px-4 text-ink hover:bg-elevated"
            >
              Request transfer
            </SubmitButton>
          </div>
        </form>
      </div>
      <ErrorMessage
        error={clientError ?? (!state.success ? state.error : null)}
        context="order"
      />
      {showSuccess && (
        <div
          role="status"
          className="flex w-full items-center justify-between self-stretch rounded-tile border border-success/30 bg-success-soft/60 p-4"
        >
          <div className="flex items-center gap-x-2.5">
            <CheckCircleMiniSolid className="h-4 w-4 text-success" />
            <div className="flex flex-col gap-y-0.5">
              <Text className="text-[13px] font-semibold text-ink">
                Transfer for order {state.order?.id} requested
              </Text>
              <Text className="text-[12px] text-ink-muted">
                Transfer confirmation email sent to {state.order?.email}
              </Text>
            </div>
          </div>
          <IconButton
            className="h-fit"
            onClick={() => setShowSuccess(false)}
          >
            <XCircleSolid className="h-4 w-4 text-ink-muted" />
          </IconButton>
        </div>
      )}
    </div>
  )
}
