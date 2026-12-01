"use client"

import { Radio, RadioGroup } from "@headlessui/react"
import { saveShippingAddressDetails, setShippingMethod } from "@lib/data/cart"
import {
  calculatePriceForShippingOption,
} from "@lib/data/fulfillment"
import { convertToLocale } from "@lib/util/money"
import { CheckCircleSolid, Loader } from "@medusajs/icons"
import { HttpTypes } from "@medusajs/types"
import ErrorMessage from "@modules/checkout/components/error-message"
import Divider from "@modules/common/components/divider"
import Input from "@modules/common/components/input"
import MedusaRadio from "@modules/common/components/radio"
import { Button, clx, Heading, Text } from "@modules/common/components/ui"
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
  const [formError, setFormError] = useState<string | null>(null)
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
            message:
              cause instanceof Error
                ? cause.message
                : "Could not calculate delivery prices.",
          })
        }
      })

    return () => {
      active = false
    }
  }, [cart.id, pricingKey, shippingMethods])

  const handleEdit = () => {
    router.push(pathname + "?step=delivery", { scroll: false })
  }

  const handleChooseShippingMethod = (id: string) => {
    setFormError(null)
    setShippingMethodId(id)
  }

  const handleSubmit = async () => {
    if (!selectedOption || !shippingMethodId || !selectedMethodKind) {
      setFormError("Select an available delivery method.")
      return
    }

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
        cause instanceof Error ? cause.message : "Could not save delivery details."
      )
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="bg-surface">
      <div className="mb-6 flex flex-row items-center justify-between">
        <Heading
          level="h2"
          className={clx("flex flex-row items-baseline gap-x-2 text-xl-semi", {
            "opacity-50 pointer-events-none select-none":
              !isOpen && cart.shipping_methods?.length === 0,
          })}
        >
          Delivery
          {!isOpen && (cart.shipping_methods?.length ?? 0) > 0 && (
            <CheckCircleSolid />
          )}
        </Heading>
        {!isOpen &&
          cart?.shipping_address &&
          cart?.billing_address &&
          cart?.email && (
            <Text>
              <button
                onClick={handleEdit}
                className="text-ink-muted hover:text-ink"
                data-testid="edit-delivery-button"
              >
                Edit
              </button>
            </Text>
          )}
      </div>
      {isOpen ? (
        <>
          <div className="grid">
            <div className="flex flex-col">
              <span className="font-medium txt-medium text-ui-fg-base">
                Shipping method
              </span>
              <span className="mb-4 text-ui-fg-muted txt-medium">
                Delivery options for your selected Kenya area
              </span>
            </div>
            <div data-testid="delivery-options-container">
              <div className="pb-8 pt-2 md:pt-0">
                <RadioGroup
                  value={shippingMethodId}
                  onChange={handleChooseShippingMethod}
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

                    return (
                      <Radio
                        key={option.id}
                        value={option.id}
                        data-testid="delivery-option-radio"
                        disabled={isDisabled}
                        className={clx(
                          "mb-2 flex cursor-pointer items-center justify-between rounded-tile border border-line px-8 py-4 text-small-regular hover:shadow-card",
                          {
                            "border-line-strong":
                              option.id === shippingMethodId,
                            "cursor-not-allowed hover:shadow-none": isDisabled,
                          }
                        )}
                      >
                        <div className="flex items-center gap-x-4">
                          <MedusaRadio
                            checked={option.id === shippingMethodId}
                          />
                          <div className="flex flex-col">
                            <span className="text-base-regular">
                              {option.name}
                            </span>
                            {getOptionDataText(option, "delivery_estimate") && (
                              <span className="text-small-regular text-ui-fg-muted">
                                {getOptionDataText(option, "delivery_estimate")}
                              </span>
                            )}
                            {getOptionDataText(option, "cutoff") && (
                              <span className="text-small-regular text-ui-fg-muted">
                                Cutoff: {getOptionDataText(option, "cutoff")}
                              </span>
                            )}
                          </div>
                        </div>
                        <span className="justify-self-end text-ui-fg-base">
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
                      </Radio>
                    )
                  })}
                </RadioGroup>
              </div>
            </div>
          </div>

          {selectedMethodKind === "mtaani" && (
            <div className="mb-6 max-w-xl">
              <Input
                label="Pickup point or agent"
                name="pickup_agent"
                value={pickupAgent}
                onChange={(event) => setPickupAgent(event.target.value)}
                required
                data-testid="pickup-agent-input"
              />
            </div>
          )}
          {selectedMethodKind === "fargo" && (
            <div className="mb-6 max-w-xl">
              <Input
                label="Town and nearest branch"
                name="fargo_town_and_branch"
                value={fargoTownAndBranch}
                onChange={(event) =>
                  setFargoTownAndBranch(event.target.value)
                }
                required
                data-testid="fargo-delivery-details-input"
              />
            </div>
          )}
          {selectedMethodKind === "rider" && (
            <div className="mb-6 max-w-xl">
              <Input
                label="Delivery location link or map pin (optional)"
                name="map_pin"
                value={mapPin}
                onChange={(event) => setMapPin(event.target.value)}
                data-testid="delivery-map-pin-input"
              />
            </div>
          )}

          <div>
            <ErrorMessage
              error={error}
              data-testid="delivery-option-error-message"
            />
            <Button
              size="large"
              className="mt"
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
        </>
      ) : (
        <div className="text-small-regular">
          {cart && (cart.shipping_methods?.length ?? 0) > 0 && (
            <div className="flex w-1/3 flex-col">
              <Text className="txt-medium-plus mb-1 text-ui-fg-base">
                Method
              </Text>
              <Text className="txt-medium text-ui-fg-subtle">
                {cart.shipping_methods!.at(-1)!.name}{" "}
                {convertToLocale({
                  amount: cart.shipping_methods!.at(-1)!.amount!,
                  currency_code: cart.currency_code,
                })}
              </Text>
            </div>
          )}
        </div>
      )}
      <Divider className="mt-8" />
    </div>
  )
}

export default Shipping
