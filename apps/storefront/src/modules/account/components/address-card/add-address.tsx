"use client"

import { Plus } from "@medusajs/icons"
import { Button } from "@modules/common/components/ui"
import { useActionState, useState } from "react"

import { addCustomerAddress } from "@lib/data/customer"
import useToggleState from "@lib/hooks/use-toggle-state"
import { validateCustomerAddressForm } from "@lib/util/form-validation"
import { HttpTypes } from "@medusajs/types"
import CountrySelect from "@modules/checkout/components/country-select"
import ErrorMessage from "@modules/checkout/components/error-message"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import Input from "@modules/common/components/input"
import Modal from "@modules/common/components/modal"

const AddAddress = ({
  region,
}: {
  region: HttpTypes.StoreRegion
  addresses: HttpTypes.StoreCustomerAddress[]
}) => {
  const { state, open, close: closeModal } = useToggleState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const clearFieldError = (name: string) => {
    setFieldErrors((prev) => {
      if (!prev[name]) return prev
      const next = { ...prev }
      delete next[name]
      return next
    })
  }

  const [formState, formAction] = useActionState(
    async (
      previousState: { success: boolean; error: string | null },
      formData: FormData
    ) => {
      const result = await addCustomerAddress(previousState, formData)
      if (result.success) {
        setFieldErrors({})
        closeModal()
      }
      return result
    },
    { success: false, error: null }
  )

  const close = () => {
    setFieldErrors({})
    closeModal()
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    const errors = validateCustomerAddressForm(new FormData(event.currentTarget))
    if (Object.keys(errors).length > 0) {
      event.preventDefault()
      setFieldErrors(errors)
      const firstKey = Object.keys(errors)[0]
      const target = firstKey
        ? event.currentTarget.elements.namedItem(firstKey)
        : null
      if (target && "focus" in target && typeof target.focus === "function") {
        target.focus()
      }
      return
    }
    setFieldErrors({})
  }

  return (
    <>
      <button
        type="button"
        className="flex min-h-[210px] h-full w-full flex-col justify-between rounded-card border border-dashed border-ink/25 bg-canvas/70 p-5 text-left transition-colors hover:border-ink/50 hover:bg-canvas"
        onClick={open}
        data-testid="add-address-button"
      >
        <div className="space-y-1">
          <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Add location
          </span>
          <span className="block font-serif text-[20px] font-normal text-ink">
            New address
          </span>
        </div>
        <span className="inline-flex size-10 items-center justify-center rounded-pill border border-line bg-surface text-ink">
          <Plus />
        </span>
      </button>

      <Modal isOpen={state} close={close} data-testid="add-address-modal">
        <Modal.Title>Add shipping address</Modal.Title>
        <form
          action={formAction}
          onSubmit={handleSubmit}
          noValidate
          className="flex min-h-0 flex-1 flex-col"
        >
          <Modal.Body>
            <div className="flex flex-col gap-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  label="First name"
                  name="first_name"
                  required
                  autoComplete="given-name"
                  error={fieldErrors.first_name}
                  onChange={() => clearFieldError("first_name")}
                  data-testid="first-name-input"
                />
                <Input
                  label="Last name"
                  name="last_name"
                  required
                  autoComplete="family-name"
                  error={fieldErrors.last_name}
                  onChange={() => clearFieldError("last_name")}
                  data-testid="last-name-input"
                />
              </div>
              <Input
                label="Company / Building (optional)"
                name="company"
                autoComplete="organization"
                data-testid="company-input"
              />
              <Input
                label="Address"
                name="address_1"
                required
                autoComplete="address-line1"
                error={fieldErrors.address_1}
                onChange={() => clearFieldError("address_1")}
                data-testid="address-1-input"
              />
              <Input
                label="Apartment, estate, or Pick-Up Mtaani spot"
                name="address_2"
                autoComplete="address-line2"
                data-testid="address-2-input"
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[144px_1fr]">
                <Input
                  label="Postal code"
                  name="postal_code"
                  required
                  autoComplete="postal-code"
                  error={fieldErrors.postal_code}
                  onChange={() => clearFieldError("postal_code")}
                  data-testid="postal-code-input"
                />
                <Input
                  label="City / Town"
                  name="city"
                  required
                  autoComplete="locality"
                  error={fieldErrors.city}
                  onChange={() => clearFieldError("city")}
                  data-testid="city-input"
                />
              </div>
              <Input
                label="County / Province"
                name="province"
                autoComplete="address-level1"
                data-testid="state-input"
              />
              <CountrySelect
                region={region}
                name="country_code"
                required
                autoComplete="country"
                data-testid="country-select"
              />
              <Input
                label="Phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                error={fieldErrors.phone}
                hint="e.g. 0712 345 678"
                onChange={() => clearFieldError("phone")}
                data-testid="phone-input"
              />
            </div>
            <ErrorMessage
              error={formState.error}
              context="account"
              data-testid="address-error"
            />
          </Modal.Body>
          <Modal.Footer>
            <Button
              type="reset"
              variant="secondary"
              onClick={close}
              className="h-10 rounded-pill border border-line bg-canvas px-4 text-ink hover:bg-elevated"
              data-testid="cancel-button"
            >
              Cancel
            </Button>
            <SubmitButton
              className="h-10 rounded-pill px-5"
              data-testid="save-button"
            >
              Save address
            </SubmitButton>
          </Modal.Footer>
        </form>
      </Modal>
    </>
  )
}

export default AddAddress
