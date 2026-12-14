"use client"
import { createTransferRequest } from "@lib/data/orders"
import { CheckCircleMiniSolid, XCircleSolid } from "@medusajs/icons"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import { Heading, IconButton, Input, Text } from "@modules/common/components/ui"
import { useActionState, useState } from "react"

export default function TransferRequestForm() {
  const [showSuccess, setShowSuccess] = useState(false)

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
          className="flex flex-col gap-y-2 sm:items-end"
        >
          <div className="flex w-full flex-col gap-y-2.5 sm:flex-row sm:items-center sm:gap-x-2">
            <Input
              className="h-10 w-full rounded-tile bg-surface"
              name="order_id"
              placeholder="Order ID (e.g. order_01...)"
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
      {!state.success && state.error && (
        <Text className="text-[13px] text-danger sm:text-right">
          {state.error}
        </Text>
      )}
      {showSuccess && (
        <div className="flex w-full items-center justify-between self-stretch rounded-tile border border-emerald-200 bg-emerald-50 p-4">
          <div className="flex items-center gap-x-2.5">
            <CheckCircleMiniSolid className="h-4 w-4 text-emerald-600" />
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
