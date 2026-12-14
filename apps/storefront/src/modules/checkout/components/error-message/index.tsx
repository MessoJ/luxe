import { AlertCircle } from "lucide-react"
import { formatCustomerError } from "@lib/util/checkout-error"

const ErrorMessage = ({
  error,
  "data-testid": dataTestid,
}: {
  error?: string | null
  "data-testid"?: string
}) => {
  if (!error) {
    return null
  }

  const safeError = formatCustomerError(
    error,
    "We couldn't complete this step. Your details are saved — please try again.",
  )

  return (
    <div
      role="alert"
      aria-live="polite"
      data-testid={dataTestid}
      className="mt-2.5 flex items-start gap-2.5 rounded-tile border border-danger/30 bg-danger/5 px-3.5 py-2.5 text-[13px] leading-[19px] text-danger"
    >
      <AlertCircle
        size={16}
        aria-hidden="true"
        className="mt-0.5 shrink-0 text-danger"
      />
      <span>{safeError}</span>
    </div>
  )
}

export default ErrorMessage
