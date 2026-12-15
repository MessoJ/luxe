"use client"

import { Radio, RadioGroup } from "@headlessui/react"
import { saveShippingAddressDetails, setShippingMethod } from "@lib/data/cart"
import {
  calculatePriceForShippingOption,
} from "@lib/data/fulfillment"
import { convertToLocale } from "@lib/util/money"
import { formatCustomerError } from "@lib/util/checkout-error"
import { Loader } from "@medusajs/icons"
import { HttpTypes } from "@medusajs/types"
import ErrorMessage from "@modules/checkout/components/error-message"
import Input from "@modules/common/components/input"
import MedusaRadio from "@modules/common/components/radio"
import { Button, clx, Heading, Text } from "@modules/common/components/ui"
import {
  checkoutCardClassName,
  CheckoutStepBadge,
} from "../step-badge"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"

type ShippingProps = {
  cart: HttpTypes.StoreCart
  availableShippingMethods: HttpTypes.StoreCartShippingOption[]
}

type MethodKind = "rider" | "mtaani" | "fargo"

function getMethodKind(
  option: HttpTypes.StoreCartShippingOption
): MethodKind | null {
  const kind = option.data?.method_kind
  return kind === "rider" || kind === "mtaani" || kind === "fargo"
    ? kind
    : null
}

function getOptionDataText(
  option: HttpTypes.StoreCartShippingOption,
  key: "cutoff" | "delivery_estimate"
) {
  const value = option.data?.[key]
  return typeof value === "string" ? value : null
}

const Shipping: React.FC<ShippingProps> = ({
  cart,
  availableShippingMethods,
}) => {
  const [isLoading, setIsLoading] = useState(false)
  const [priceState, setPriceState] = useState<{
    key: string
    prices: Record<string, number>
  } | null>(null)
  const [priceError, setPriceError] = useState<{
    key: string
    message: string
  } | null>(null)
  const [priceRetryTick, setPriceRetryTick] = useState(0)
  const [formError, setFormError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [shippingMethodId, setShippingMethodId] = useState(
    cart.shipping_methods?.at(-1)?.shipping_option_id ?? ""
  )
  const [pickupAgent, setPickupAgent] = useState(
    typeof cart.shipping_address?.metadata?.pickup_agent === "string"
      ? cart.shipping_address.metadata.pickup_agent
      : ""
  )
  const [fargoTownAndBranch, setFargoTownAndBranch] = useState(
    typeof cart.shipping_address?.metadata?.fargo_town_and_branch === "string"
      ? cart.shipping_address.metadata.fargo_town_and_branch
      : ""
  )
  const [mapPin, setMapPin] = useState(
    typeof cart.shipping_address?.metadata?.map_pin === "string"
      ? cart.shipping_address.metadata.map_pin
      : ""
  )

  const shippingMethods = availableShippingMethods
  const pricingKey = `${cart.id}:${shippingMethods
    .map((method) => `${method.id}:${method.price_type}`)
    .join("|")}`
  const isLoadingPrices = priceState?.key !== pricingKey
  const calculatedPricesMap =
    priceState?.key === pricingKey ? priceState.prices : {}
  const error =
    formError ??
    (priceError?.key === pricingKey ? priceError.message : null)
  const selectedOption = shippingMethods.find(
    (option) => option.id === shippingMethodId
  )
  const selectedMethodKind = selectedOption
    ? getMethodKind(selectedOption)
    : null

  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const isOpen = searchParams.get("step") === "delivery"

  useEffect(() => {
    let active = true

    const calculatedMethods = shippingMethods.filter(
      (method) => method.price_type === "calculated"
    )

    Promise.all(
      calculatedMethods.map(async (method) => {
        const calculated = await calculatePriceForShippingOption(
          method.id,
          cart.id
        )
        if (typeof calculated?.amount !== "number") {
          throw new Error(`Could not calculate the price for ${method.name}.`)
        }
        return [method.id, calculated.amount] as const
      })
    )
      .then((prices) => {
        if (active) {
          setPriceState({
            key: pricingKey,
            prices: Object.fromEntries(prices),
          })
          setPriceError(null)
        }
      })
      .catch((cause) => {
        if (active) {
          setPriceState({ key: pricingKey, prices: {} })
          setPriceError({
            key: pricingKey,
            message: formatCustomerError(
              cause,
              "Could not calculate delivery prices. Please try again."
            ),
          })
        }
      })

    return () => {
      active = false
    }
  }, [cart.id, priceRetryTick, pricingKey, shippingMethods])

  const handleEdit = () => {
    router.push(pathname + "?step=delivery", { scroll: false })
  }

  const handleChooseShippingMethod = (id: string) => {
    setFormError(null)
    setFieldErrors({})
    setShippingMethodId(id)
  }

  const handleSubmit = async () => {
    if (!selectedOption || !shippingMethodId || !selectedMethodKind) {
      setFormError("Select an available delivery method to continue.")
      return
    }

    if (selectedMethodKind === "mtaani" && pickupAgent.trim().length < 2) {
      const msg = "Enter the Pick-Up Mtaani agent or pickup point name."
      setFieldErrors({ pickup_agent: msg })
      setFormError(msg)
      return
    }

    if (
      selectedMethodKind === "fargo" &&
      fargoTownAndBranch.trim().length < 3
    ) {
      const msg = "Enter your town and nearest Fargo branch or street address."
      setFieldErrors({ fargo_town_and_branch: msg })
      setFormError(msg)
      return
    }

    setFieldErrors({})
    setFormError(null)
    setIsLoading(true)
    try {
      if (selectedMethodKind === "mtaani") {
        await saveShippingAddressDetails({
          kind: "mtaani",
          pickupAgent,
        })
      } else if (selectedMethodKind === "fargo") {
        await saveShippingAddressDetails({
          kind: "fargo",
          fargoTownAndBranch,
        })
      } else {
        await saveShippingAddressDetails({
          kind: "rider",
          mapPin,
        })
      }

      await setShippingMethod({
        cartId: cart.id,
        shippingMethodId,
      })
      router.push(pathname + "?step=payment", { scroll: false })
    } catch (cause) {
      setFormError(
        formatCustomerError(
          cause,
          "We couldn't save your delivery details. Your address is saved — please try again.",
          "checkout"
        )
      )
    } finally {
      setIsLoading(false)
    }
  }

  const hasDelivery = (cart.shipping_methods?.length ?? 0) > 0

  return (
    <section className={checkoutCardClassName({ isOpen, isComplete: hasDelivery })}>
      <div className="flex flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <CheckoutStepBadge
            stepNumber={2}
            isOpen={isOpen}
            isComplete={hasDelivery}
          />
          <Heading
            level="h2"
            className={clx("text-[20px] font-bold leading-[26px] text-ink", {
              "text-ink-muted": !isOpen && !hasDelivery,
            })}
          >
            Delivery
          </Heading>
        </div>
        {!isOpen &&
          cart?.shipping_address &&
          cart?.billing_address &&
          cart?.email && (
            <button
              type="button"
              onClick={handleEdit}
              className="inline-flex min-h-9 items-center rounded-pill border border-line bg-surface px-3.5 py-1.5 text-[13px] font-semibold text-ink transition-colors hover:border-line-strong hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              data-testid="edit-delivery-button"
            >
              Edit
            </button>
          )}
      </div>
      {isOpen ? (
        <div className="mt-5">
          <div className="mb-4 flex flex-col gap-0.5">
            <span className="text-[15px] font-semibold leading-[22px] text-ink">
              Shipping method
            </span>
            <span className="text-[13px] leading-[18px] text-ink-muted">
              Delivery options for your selected Kenya area
            </span>
          </div>
          <div data-testid="delivery-options-container">
            <RadioGroup
              value={shippingMethodId}
              onChange={handleChooseShippingMethod}
              className="flex flex-col gap-3"
            >
              {shippingMethods.map((option) => {
                const amount =
                  option.price_type === "flat"
                    ? option.amount
                    : calculatedPricesMap[option.id]
                const isDisabled =
                  option.price_type === "calculated" &&
                  !isLoadingPrices &&
                  typeof amount !== "number"
                const isSelected = option.id === shippingMethodId

                return (
                  <Radio
                    key={option.id}
                    value={option.id}
                    data-testid="delivery-option-radio"
                    disabled={isDisabled}
                    className={clx(
                      "flex cursor-pointer items-start justify-between gap-4 rounded-tile border px-4 py-3.5 transition-colors sm:items-center sm:px-5 sm:py-4",
                      {
                        "border-line-strong bg-canvas/70": isSelected,
                        "border-line bg-surface hover:border-line-strong/50 hover:bg-canvas/40":
                          !isSelected && !isDisabled,
                        "cursor-not-allowed border-line/60 opacity-60":
                          isDisabled,
                      }
                    )}
                  >
                    <div className="flex min-w-0 items-start gap-3 sm:items-center sm:gap-4">
                      <div className="pt-0.5 sm:pt-0">
                        <MedusaRadio checked={isSelected} />
                      </div>
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <span className="text-[15px] font-semibold leading-[22px] text-ink">
                          {option.name}
                        </span>
                        {getOptionDataText(option, "delivery_estimate") && (
                          <span className="text-[13px] leading-[18px] text-ink-muted">
                            {getOptionDataText(option, "delivery_estimate")}
                          </span>
                        )}
                        {getOptionDataText(option, "cutoff") && (
                          <span className="text-[12px] leading-4 text-ink-muted">
                            Cutoff: {getOptionDataText(option, "cutoff")}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1 text-right">
                      <span className="text-[15px] font-bold leading-[22px] tabular-nums text-ink">
                        {typeof amount === "number" ? (
                          convertToLocale({
                            amount,
                            currency_code: cart.currency_code,
                          })
                        ) : isLoadingPrices ? (
                          <Loader />
                        ) : (
                          "-"
                        )}
                      </span>
                      {typeof amount === "number" && amount === 0 && (
                        <span className="rounded-pill bg-success-soft px-2 py-0.5 text-[11px] font-semibold leading-4 text-success">
                          Free delivery
                        </span>
                      )}
                    </div>
                  </Radio>
                )
              })}
            </RadioGroup>
          </div>

          {selectedMethodKind === "mtaani" && (
            <div className="mt-4 max-w-xl">
              <Input
                label="Pickup point or agent"
                name="pickup_agent"
                value={pickupAgent}
                onChange={(event) => {
                  setPickupAgent(event.target.value)
                  setFieldErrors({})
                  setFormError(null)
                }}
                error={fieldErrors.pickup_agent}
                required
                data-testid="pickup-agent-input"
              />
            </div>
          )}
          {selectedMethodKind === "fargo" && (
            <div className="mt-4 max-w-xl">
              <Input
                label="Town and nearest branch"
                name="fargo_town_and_branch"
                value={fargoTownAndBranch}
                onChange={(event) => {
                  setFargoTownAndBranch(event.target.value)
                  setFieldErrors({})
                  setFormError(null)
                }}
                error={fieldErrors.fargo_town_and_branch}
                required
                data-testid="fargo-delivery-details-input"
              />
            </div>
          )}
          {selectedMethodKind === "rider" && (
            <div className="mt-4 max-w-xl">
              <Input
                label="Delivery location link or map pin (optional)"
                name="map_pin"
                value={mapPin}
                onChange={(event) => setMapPin(event.target.value)}
                data-testid="delivery-map-pin-input"
              />
            </div>
          )}

          <div className="mt-6">
            <ErrorMessage
              error={error}
              context="checkout"
              actionLabel={
                !formError && priceError?.key === pricingKey
                  ? "Try again"
                  : undefined
              }
              onAction={
                !formError && priceError?.key === pricingKey
                  ? () => {
                      setPriceError(null)
                      setPriceState(null)
                      setPriceRetryTick((tick) => tick + 1)
                    }
                  : undefined
              }
              data-testid="delivery-option-error-message"
            />
            <Button
              size="large"
              className="mt-2 w-full sm:w-auto"
              onClick={handleSubmit}
              isLoading={isLoading}
              disabled={
                !selectedOption ||
                isLoadingPrices ||
                (selectedOption.price_type === "calculated" &&
                  typeof calculatedPricesMap[selectedOption.id] !== "number")
              }
              data-testid="submit-delivery-option-button"
            >
              Continue to payment
            </Button>
          </div>
        </div>
      ) : (
        cart &&
        hasDelivery && (
          <div className="mt-4 rounded-tile border border-line/80 bg-canvas/50 p-4">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <Text className="text-[12px] font-semibold uppercase tracking-wide text-ink-muted">
                  Selected method
                </Text>
                <Text className="mt-0.5 text-[15px] font-semibold text-ink">
                  {cart.shipping_methods!.at(-1)!.name}
                </Text>
              </div>
              <Text className="text-[15px] font-bold tabular-nums text-ink">
                {convertToLocale({
                  amount: cart.shipping_methods!.at(-1)!.amount!,
                  currency_code: cart.currency_code,
                })}
              </Text>
            </div>
          </div>
        )
      )}
    </section>
  )
}

export default Shipping
