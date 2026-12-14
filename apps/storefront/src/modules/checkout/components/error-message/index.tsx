import { formatCustomerError } from "@lib/util/checkout-error"

const ErrorMessage = ({ error, 'data-testid': dataTestid }: { error?: string | null, 'data-testid'?: string }) => {
  if (!error) {
    return null
  }

  const safeError = formatCustomerError(
    error,
    "We couldn't complete this step. Please try again.",
  )

  return (
    <div className="pt-2 text-rose-500 text-small-regular" data-testid={dataTestid}>
      <span>{safeError}</span>
    </div>
  )
}

export default ErrorMessage
