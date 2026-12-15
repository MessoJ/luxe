"use client"

import {
  deleteCustomerAddress,
  updateCustomerAddress,
} from "@lib/data/customer"
import useToggleState from "@lib/hooks/use-toggle-state"
import { validateCustomerAddressForm } from "@lib/util/form-validation"
import { PencilSquare as Edit, Trash } from "@medusajs/icons"
import { HttpTypes } from "@medusajs/types"
import CountrySelect from "@modules/checkout/components/country-select"
import ErrorMessage from "@modules/checkout/components/error-message"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import Input from "@modules/common/components/input"
import Modal from "@modules/common/components/modal"
import { Button, Heading, Text, clx } from "@modules/common/components/ui"
import Spinner from "@modules/common/icons/spinner"
import React, { useActionState, useState } from "react"

type EditAddressProps = {
  region: HttpTypes.StoreRegion
  address: HttpTypes.StoreCustomerAddress
  isActive?: boolean
}

const EditAddress: React.FC<EditAddressProps> = ({
  region,
  address,
  isActive = false,
}) => {
  const [removing, setRemoving] = useState(false)
  const [removeError, setRemoveError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const { state, open, close: closeModal } = useToggleState(false)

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
      const result = await updateCustomerAddress(previousState, formData)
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

  const removeAddress = async () => {
    setRemoving(true)
    setRemoveError(null)
    const result = await deleteCustomerAddress(address.id)
    if (!result.success) {
      setRemoveError(
        result.error ||
          "We couldn't remove that address right now. Please try again."
      )
    }
    setRemoving(false)
  }

  return (
    <>
      <div
        className={clx(
          "flex min-h-[210px] h-full w-full flex-col justify-between rounded-card border bg-canvas p-5 transition-colors",
          isActive ? "border-ink" : "border-line"
        )}
        data-testid="address-container"
      >
        <div className="flex flex-col">
          <div className="flex items-start justify-between gap-2">
            <Heading
              className="text-left font-serif text-[20px] font-normal leading-6 text-ink"
              data-testid="address-name"
            >
              {address.first_name} {address.last_name}
            </Heading>
            <div className="flex flex-wrap justify-end gap-1">
              {address.is_default_shipping ? (
                <span className="rounded-pill border border-line bg-surface px-2.5 py-0.5 text-[11px] font-medium text-ink">
                  Default delivery
                </span>
              ) : null}
              {address.is_default_billing ? (
                <span className="rounded-pill border border-line bg-surface px-2.5 py-0.5 text-[11px] font-medium text-ink-muted">
                  Billing
                </span>
              ) : null}
            </div>
          </div>
          {address.company && (
            <Text
              className="mt-1 text-[13px] text-ink-muted"
              data-testid="address-company"
            >
              {address.company}
            </Text>
          )}
          <Text className="mt-2.5 flex flex-col gap-0.5 text-left text-[13px] leading-[19px] text-ink-muted">
            <span className="text-ink" data-testid="address-address">
              {address.address_1}
              {address.address_2 && <span>, {address.address_2}</span>}
            </span>
            <span data-testid="address-postal-city">
              {[address.postal_code, address.city].filter(Boolean).join(", ")}
            </span>
            <span data-testid="address-province-country">
              {address.province && `${address.province}, `}
              {address.country_code?.toUpperCase()}
            </span>
            {address.phone ? (
              <span className="pt-1 tabular-nums text-ink">{address.phone}</span>
            ) : null}
          </Text>
        </div>
        <div className="mt-4 space-y-2 border-t border-line pt-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="inline-flex h-9 items-center gap-x-1.5 rounded-pill border border-line bg-surface px-3.5 text-[12px] font-medium text-ink transition-colors hover:bg-elevated"
              onClick={open}
              data-testid="address-edit-button"
            >
              <Edit />
              Edit
            </button>
            <button
              type="button"
              className="inline-flex h-9 items-center gap-x-1.5 rounded-pill border border-line bg-surface px-3.5 text-[12px] font-medium text-ink-muted transition-colors hover:border-danger/30 hover:bg-danger/5 hover:text-danger"
              onClick={removeAddress}
              disabled={removing}
              data-testid="address-delete-button"
            >
              {removing ? <Spinner /> : <Trash />}
              Remove
            </button>
          </div>
          <ErrorMessage error={removeError} context="account" />
        </div>
      </div>

      <Modal isOpen={state} close={close} data-testid="edit-address-modal">
        <Modal.Title>Edit address</Modal.Title>
        <form
          action={formAction}
          onSubmit={handleSubmit}
          noValidate
          className="flex min-h-0 flex-1 flex-col"
        >
          <input type="hidden" name="addressId" value={address.id} />
          <Modal.Body>
            <div className="grid grid-cols-1 gap-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  label="First name"
                  name="first_name"
                  required
                  autoComplete="given-name"
                  defaultValue={address.first_name || undefined}
                  error={fieldErrors.first_name}
                  onChange={() => clearFieldError("first_name")}
                  data-testid="first-name-input"
                />
                <Input
                  label="Last name"
                  name="last_name"
                  required
                  autoComplete="family-name"
                  defaultValue={address.last_name || undefined}
                  error={fieldErrors.last_name}
                  onChange={() => clearFieldError("last_name")}
                  data-testid="last-name-input"
                />
              </div>
              <Input
                label="Company / Building (optional)"
                name="company"
                autoComplete="organization"
                defaultValue={address.company || undefined}
                data-testid="company-input"
              />
              <Input
                label="Address"
                name="address_1"
                required
                autoComplete="address-line1"
                defaultValue={address.address_1 || undefined}
                error={fieldErrors.address_1}
                onChange={() => clearFieldError("address_1")}
                data-testid="address-1-input"
              />
              <Input
                label="Apartment, estate, or Pick-Up Mtaani spot"
                name="address_2"
                autoComplete="address-line2"
                defaultValue={address.address_2 || undefined}
                data-testid="address-2-input"
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[144px_1fr]">
                <Input
                  label="Postal code"
                  name="postal_code"
                  required
                  autoComplete="postal-code"
                  defaultValue={address.postal_code || undefined}
                  error={fieldErrors.postal_code}
                  onChange={() => clearFieldError("postal_code")}
                  data-testid="postal-code-input"
                />
                <Input
                  label="City / Town"
                  name="city"
                  required
                  autoComplete="locality"
                  defaultValue={address.city || undefined}
                  error={fieldErrors.city}
                  onChange={() => clearFieldError("city")}
                  data-testid="city-input"
                />
              </div>
              <Input
                label="County / Province"
                name="province"
                autoComplete="address-level1"
                defaultValue={address.province || undefined}
                data-testid="state-input"
              />
              <CountrySelect
                name="country_code"
                region={region}
                required
                autoComplete="country"
                defaultValue={address.country_code || undefined}
                data-testid="country-select"
              />
              <Input
                label="Phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                defaultValue={address.phone || undefined}
                error={fieldErrors.phone}
                hint="e.g. 0712 345 678"
                onChange={() => clearFieldError("phone")}
                data-testid="phone-input"
              />
            </div>
            <ErrorMessage error={formState.error} context="account" />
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
              Save changes
            </SubmitButton>
          </Modal.Footer>
        </form>
      </Modal>
    </>
  )
}

export default EditAddress
