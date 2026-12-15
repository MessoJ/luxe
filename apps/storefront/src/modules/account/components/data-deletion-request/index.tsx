"use client"

import {
  requestCustomerDataDeletion,
  type CustomerDataDeletionRequest,
} from "@lib/data/customer"
import ErrorMessage from "@modules/checkout/components/error-message"
import { useActionState } from "react"

type DataDeletionRequestProps = {
  request: CustomerDataDeletionRequest | null
}

const initialState = { request: null, error: null }

export default function DataDeletionRequest({
  request,
}: DataDeletionRequestProps) {
  const [state, formAction, isPending] = useActionState(
    requestCustomerDataDeletion,
    initialState
  )
  const currentRequest = state.request ?? request

  return (
    <section
      className="space-y-3 rounded-tile border border-line bg-canvas p-5"
      aria-labelledby="data-deletion-heading"
    >
      <div>
        <h2
          id="data-deletion-heading"
          className="font-serif text-[20px] font-normal leading-7 text-ink"
        >
          Account data &amp; privacy
        </h2>
        <p className="mt-1 text-[13px] leading-[19px] text-ink-muted">
          Request a review of your account data. Submitting this form does not
          immediately remove your account or past orders.
        </p>
      </div>
      {currentRequest &&
      ["pending", "in_review"].includes(currentRequest.status) ? (
        <p
          role="status"
          className="inline-flex rounded-pill border border-line bg-surface px-3.5 py-1.5 text-[12px] font-medium text-ink"
        >
          Your request is {currentRequest.status.replaceAll("_", " ")}.
        </p>
      ) : (
        <form action={formAction} className="space-y-3">
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex h-10 items-center justify-center rounded-pill border border-line bg-surface px-4 text-[13px] font-medium text-ink transition-colors hover:bg-elevated disabled:opacity-50"
          >
            {isPending ? "Sending request…" : "Request account data deletion"}
          </button>
        </form>
      )}
      <ErrorMessage error={state.error} context="account" showSupportLink />
      {state.request && (
        <p role="status" className="text-[13px] text-success">
          Your request has been sent for review.
        </p>
      )}
    </section>
  )
}
