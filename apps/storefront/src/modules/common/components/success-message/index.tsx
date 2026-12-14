import { CheckCircle2 } from "lucide-react"

const SuccessMessage = ({
  message,
  detail,
  "data-testid": dataTestid,
  className = "",
}: {
  message?: string | null
  detail?: string
  "data-testid"?: string
  className?: string
}) => {
  if (!message) {
    return null
  }

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid={dataTestid}
      className={`mt-2.5 flex items-start gap-2.5 rounded-tile border border-success/30 bg-success-soft px-3.5 py-2.5 text-[13px] leading-[19px] text-success ${className}`}
    >
      <CheckCircle2
        size={16}
        aria-hidden="true"
        className="mt-0.5 shrink-0 text-success"
      />
      <div className="min-w-0">
        <p className="font-medium text-ink">{message}</p>
        {detail ? (
          <p className="mt-0.5 text-[12px] leading-[17px] text-ink-muted">
            {detail}
          </p>
        ) : null}
      </div>
    </div>
  )
}

export default SuccessMessage
