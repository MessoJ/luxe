import { HttpTypes } from "@medusajs/types"
import type { LuxeShippingArea } from "@lib/data/fulfillment"
import { Container, Label, clx } from "@modules/common/components/ui"
import Checkbox from "@modules/common/components/checkbox"
import Input from "@modules/common/components/input"
import { mapKeys } from "lodash"
import { AlertCircle, Lock } from "lucide-react"
import React, { useMemo, useState } from "react"
import AddressSelect from "../address-select"

type ShippingAddressProps = {
  customer: HttpTypes.StoreCustomer | null
  cart: HttpTypes.StoreCart | null
  shippingAreas: LuxeShippingArea[]
  checked: boolean
  onChange: () => void
  fieldErrors?: Record<string, string>
  onClearFieldError?: (name: string) => void
}

const getInitialFormData = (
  cart: HttpTypes.StoreCart | null,
  customer: HttpTypes.StoreCustomer | null,
  shippingAreas: LuxeShippingArea[]
) => {
  const address = cart?.shipping_address
  const location = address
    ? shippingAreas.find(
        (area) =>
          area.city === address.city &&
          area.provinceCode === address.province?.toLowerCase()
      )
    : undefined

  return {
    "shipping_address.first_name": address?.first_name || "",
    "shipping_address.last_name": address?.last_name || "",
    "shipping_address.address_1": address?.address_1 || "",
    "shipping_address.postal_code": address?.postal_code || "",
    "shipping_address.city": address ? location?.city || "" : "",
    "shipping_address.country_code": "ke",
    "shipping_address.province": address ? location?.provinceCode || "" : "",
    "shipping_address.phone": address?.phone || "",
    email: cart?.email || customer?.email || "",
  }
}

const ShippingAddress = (props: ShippingAddressProps) => {
  const initialFormData = getInitialFormData(
    props.cart,
    props.customer,
    props.shippingAreas
  )

  return (
    <ShippingAddressForm
      key={JSON.stringify(initialFormData)}
      {...props}
      initialFormData={initialFormData}
    />
  )
}

const ShippingAddressForm = ({
  customer,
  cart,
  shippingAreas,
  checked,
  onChange,
  fieldErrors = {},
  onClearFieldError,
  initialFormData,
}: ShippingAddressProps & {
  initialFormData: Record<string, string>
}) => {
  const [formData, setFormData] =
    useState<Record<string, string>>(initialFormData)
  const [discreetPackaging, setDiscreetPackaging] = useState(
    cart?.metadata?.discreet_packaging !== false
  )

  const countriesInRegion = useMemo(
    () => cart?.region?.countries?.map((c) => c.iso_2),
    [cart?.region]
  )

  // check if customer has saved addresses that are in the current region
  const addressesInRegion = useMemo(
    () =>
      customer?.addresses.filter(
        (a) => a.country_code && countriesInRegion?.includes(a.country_code)
      ),
    [customer?.addresses, countriesInRegion]
  )

  const setFormAddress = (
    address?: HttpTypes.StoreCartAddress,
    email?: string
  ) => {
    if (address) {
      const location = shippingAreas.find(
        (area) =>
          area.city === address.city &&
          area.provinceCode === address.province?.toLowerCase()
      )
      setFormData((prevState: Record<string, string>) => ({
        ...prevState,
        "shipping_address.first_name": address?.first_name || "",
        "shipping_address.last_name": address?.last_name || "",
        "shipping_address.address_1": address?.address_1 || "",
        "shipping_address.postal_code": address?.postal_code || "",
        "shipping_address.city": location?.city || "",
        "shipping_address.country_code": "ke",
        "shipping_address.province": location?.provinceCode || "",
        "shipping_address.phone": address?.phone || "",
      }))
      onClearFieldError?.("shipping_address.first_name")
      onClearFieldError?.("shipping_address.last_name")
      onClearFieldError?.("shipping_address.address_1")
      onClearFieldError?.("shipping_address.city")
      onClearFieldError?.("shipping_address.phone")
    }

    if (email) {
      setFormData((prevState: Record<string, string>) => ({
        ...prevState,
        email: email,
      }))
      onClearFieldError?.("email")
    }
  }

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    })
    onClearFieldError?.(e.target.name)
  }

  const handleLocationChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const location = shippingAreas.find((area) => area.city === e.target.value)
    setFormData((previous) => ({
      ...previous,
      "shipping_address.city": location?.city || "",
      "shipping_address.country_code": "ke",
      "shipping_address.province": location?.provinceCode || "",
    }))
    onClearFieldError?.("shipping_address.city")
  }

  return (
    <>
      {customer && (addressesInRegion?.length || 0) > 0 && (
        <Container className="mb-6 flex flex-col gap-y-4 p-5">
          <p className="text-small-regular">
            {`Hi ${customer.first_name}, do you want to use one of your saved addresses?`}
          </p>
          <AddressSelect
            addresses={customer.addresses}
            addressInput={
              mapKeys(formData, (_, key) =>
                key.replace("shipping_address.", "")
              ) as unknown as HttpTypes.StoreCartAddress
            }
            onSelect={setFormAddress}
          />
        </Container>
      )}
      <div className="grid grid-cols-2 gap-3.5 sm:gap-4">
        <Input
          label="First name"
          name="shipping_address.first_name"
          autoComplete="given-name"
          value={formData["shipping_address.first_name"]}
          onChange={handleChange}
          error={fieldErrors["shipping_address.first_name"]}
          required
          data-testid="shipping-first-name-input"
        />
        <Input
          label="Last name"
          name="shipping_address.last_name"
          autoComplete="family-name"
          value={formData["shipping_address.last_name"]}
          onChange={handleChange}
          error={fieldErrors["shipping_address.last_name"]}
          required
          data-testid="shipping-last-name-input"
        />
        <label className="col-span-2 flex min-w-0 flex-col gap-y-1.5">
          <Label
            htmlFor="shipping_address.city"
            className="text-[13px] leading-[18px] text-ink-muted"
          >
            Delivery area or town
            <span className="ml-1 text-accent" aria-hidden="true">
              *
            </span>
            <span className="sr-only"> required</span>
          </Label>
          <select
            id="shipping_address.city"
            name="shipping_address.city"
            value={formData["shipping_address.city"]}
            onChange={handleLocationChange}
            required
            aria-required="true"
            aria-invalid={Boolean(fieldErrors["shipping_address.city"]) || undefined}
            aria-describedby={
              fieldErrors["shipping_address.city"]
                ? "shipping_address.city-error"
                : undefined
            }
            data-testid="shipping-city-select"
            className={clx(
              "h-11 w-full rounded-tile border bg-surface px-4 text-[15px] leading-[22px] text-ink transition-colors focus:outline-none focus:ring-2",
              fieldErrors["shipping_address.city"]
                ? "border-danger focus:border-danger focus:ring-danger/20"
                : "border-line focus:border-ink focus:ring-ink/20"
            )}
          >
            <option value="">Select a delivery area or town</option>
            {shippingAreas.map((area) => (
              <option
                key={`${area.provinceCode}:${area.city}`}
                value={area.city}
              >
                {area.label}
              </option>
            ))}
          </select>
          {fieldErrors["shipping_address.city"] ? (
            <p
              id="shipping_address.city-error"
              role="alert"
              className="flex items-start gap-1.5 text-[12px] leading-[17px] text-danger"
            >
              <AlertCircle
                size={13}
                aria-hidden="true"
                className="mt-0.5 shrink-0"
              />
              <span>{fieldErrors["shipping_address.city"]}</span>
            </p>
          ) : null}
        </label>
        <div className="col-span-2 grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4">
          <Input
            label="Street, estate, or building"
            name="shipping_address.address_1"
            autoComplete="street-address"
            value={formData["shipping_address.address_1"]}
            onChange={handleChange}
            error={fieldErrors["shipping_address.address_1"]}
            required
            data-testid="shipping-address-input"
          />
          <Input
            label="Postal code"
            name="shipping_address.postal_code"
            autoComplete="postal-code"
            value={formData["shipping_address.postal_code"]}
            onChange={handleChange}
            error={fieldErrors["shipping_address.postal_code"]}
            data-testid="shipping-postal-code-input"
          />
        </div>
        <div className="col-span-2 -mt-1 text-[12px] leading-4 text-ink-muted">
          Include a nearby landmark to help the delivery team find the address.
        </div>
        <input
          type="hidden"
          name="shipping_address.country_code"
          value="ke"
        />
        <input
          type="hidden"
          name="shipping_address.province"
          value={formData["shipping_address.province"]}
        />
      </div>
      <div className="my-5">
        <Checkbox
          label="Billing address same as shipping address"
          name="same_as_billing"
          checked={checked}
          onChange={onChange}
          data-testid="billing-address-checkbox"
        />
      </div>
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4">
        <Input
          label="Email"
          name="email"
          type="email"
          title="Enter a valid email address."
          autoComplete="email"
          value={formData.email}
          onChange={handleChange}
          error={fieldErrors.email}
          hint="For discreet order and delivery updates"
          required
          data-testid="shipping-email-input"
        />
        <Input
          label="Phone"
          name="shipping_address.phone"
          type="tel"
          autoComplete="tel"
          value={formData["shipping_address.phone"]}
          onChange={handleChange}
          error={fieldErrors["shipping_address.phone"]}
          hint="e.g. 0712 345 678 or +254 712 345 678"
          required
          data-testid="shipping-phone-input"
        />
      </div>
      <div className="mt-5 rounded-tile border border-line bg-surface px-4 py-3.5">
        <Checkbox
          label="Discreet packaging (on by default)"
          name="discreet_packaging"
          checked={discreetPackaging}
          onChange={(event) => setDiscreetPackaging(event.target.checked)}
          data-testid="discreet-packaging-checkbox"
        />
        <p className="mt-1.5 flex items-center gap-1.5 pl-8 text-[12px] leading-4 text-ink-muted">
          <Lock size={12} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />
          <span>Plain unbranded outer wrapping with no item details on the label.</span>
        </p>
      </div>
    </>
  )
}

export default ShippingAddress
