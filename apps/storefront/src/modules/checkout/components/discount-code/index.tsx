"use client"

import { Badge, Heading, Input, Label, Text } from "@modules/common/components/ui"
import React from "react"

import {
  applyPromotions,
  requestGuestEmailVerification,
} from "@lib/data/cart"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import Trash from "@modules/common/icons/trash"
import { formatCustomerError } from "@lib/util/checkout-error"
import { validatePromoCode } from "@lib/util/form-validation"
import { Tag } from "lucide-react"
import ErrorMessage from "../error-message"
import { SubmitButton } from "../submit-button"

type DiscountCodeProps = {
  cart: HttpTypes.StoreCart
}

const DiscountCode: React.FC<DiscountCodeProps> = ({ cart }) => {
  const [isOpen, setIsOpen] = React.useState(false)
  const [errorMessage, setErrorMessage] = React.useState("")
  const [verificationMessage, setVerificationMessage] = React.useState("")
  const [verificationError, setVerificationError] = React.useState("")
  const [isSendingVerification, setIsSendingVerification] = React.useState(false)

  const { promotions = [] } = cart
  const sendGuestVerification = async () => {
    setVerificationMessage("")
    setVerificationError("")
    setIsSendingVerification(true)
    try {
      await requestGuestEmailVerification()
      setVerificationMessage(`Verification link sent to ${cart.email}.`)
    } catch (error) {
      setVerificationError(
        formatCustomerError(
          error,
          "We couldn't send the verification link right now. Please try again in a moment.",
          "account"
        )
      )
    } finally {
      setIsSendingVerification(false)
    }
  }

  const removePromotionCode = async (code: string) => {
    setErrorMessage("")
    const validPromotions = promotions.filter(
      (promotion) => promotion.code !== code
    )

    try {
      await applyPromotions(
        validPromotions.filter((p) => p.code !== undefined).map((p) => p.code!)
      )
    } catch (e) {
      setErrorMessage(
        formatCustomerError(
          e,
          "We couldn't remove that promo code right now. Please try again.",
          "promo"
        )
      )
    }
  }

  const addPromotionCode = async (formData: FormData) => {
    setErrorMessage("")

    const code = formData.get("code")
    const codeText = typeof code === "string" ? code.trim() : ""
    const codeValidationError = validatePromoCode(codeText)
    if (codeValidationError) {
      setErrorMessage(codeValidationError)
      return
    }
    const input = document.getElementById("promotion-input") as HTMLInputElement
    const codes = promotions
      .filter((p) => p.code !== undefined)
      .map((p) => p.code!)
    codes.push(codeText)

    try {
      await applyPromotions(codes)
      if (input) {
        input.value = ""
      }
    } catch (e) {
      setErrorMessage(
        formatCustomerError(e, undefined, "promo")
      )
    }
  }

  return (
    <div className="flex w-full flex-col border-t border-line pt-4">
      <div className="text-[14px] leading-5">
        <form action={(a) => addPromotionCode(a)} className="w-full">
          <Label className="flex items-center">
            <button
              onClick={() => setIsOpen(!isOpen)}
              type="button"
              className="inline-flex min-h-10 items-center gap-2 text-[13px] font-semibold text-ink-muted underline underline-offset-4 transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              data-testid="add-discount-button"
            >
              <Tag size={14} strokeWidth={1.75} aria-hidden="true" />
              Add Promotion Code(s)
            </button>
          </Label>

          {isOpen && (
            <div className="mt-3">
              <div className="flex w-full gap-x-2">
                <Input
                  className={
                    errorMessage
                      ? "h-11 flex-1 rounded-tile border border-danger bg-surface px-4 text-[14px] text-ink focus:border-danger focus:ring-danger/20"
                      : "h-11 flex-1 rounded-tile border border-line bg-surface px-4 text-[14px] text-ink"
                  }
                  id="promotion-input"
                  name="code"
                  type="text"
                  placeholder="Enter code"
                  aria-invalid={Boolean(errorMessage) || undefined}
                  onChange={() => {
                    if (errorMessage) setErrorMessage("")
                  }}
                  autoFocus={false}
                  data-testid="discount-input"
                />
                <SubmitButton
                  variant="secondary"
                  className="min-h-11 shrink-0"
                  data-testid="discount-apply-button"
                >
                  Apply
                </SubmitButton>
              </div>

              <ErrorMessage
                error={errorMessage}
                context="promo"
                data-testid="discount-error-message"
              />
              {!cart.customer_id && cart.email && (
                <div className="mt-3 flex flex-col gap-y-2 rounded-tile bg-canvas/70 p-3">
                  <Text className="text-[13px] leading-[18px] text-ink-muted">
                    Verify your checkout email to use WELCOME10.
                  </Text>
                  <button
                    className="self-start text-[13px] font-semibold text-ink underline underline-offset-4 hover:text-ink-muted disabled:opacity-50"
                    type="button"
                    onClick={sendGuestVerification}
                    disabled={isSendingVerification}
                  >
                    {isSendingVerification
                      ? "Sending verification link..."
                      : "Send email verification link"}
                  </button>
                  <ErrorMessage
                    error={verificationError}
                    context="account"
                  />
                  {verificationMessage && (
                    <Text className="text-[13px] leading-[18px] text-success" role="status">
                      {verificationMessage}
                    </Text>
                  )}
                </div>
              )}
            </div>
          )}
        </form>

        {promotions.length > 0 && (
          <div className="w-full flex items-center">
            <div className="flex flex-col w-full">
              <Heading className="txt-medium mb-2">
                Promotion(s) applied:
              </Heading>

              {promotions.map((promotion) => {
                return (
                  <div
                    key={promotion.id}
                    className="flex items-center justify-between w-full max-w-full mb-2"
                    data-testid="discount-row"
                  >
                    <Text className="flex gap-x-1 items-baseline txt-small-plus w-4/5 pr-1">
                      <span className="truncate" data-testid="discount-code">
                        <Badge
                          color={promotion.is_automatic ? "green" : "grey"}
                        >
                          {promotion.code}
                        </Badge>{" "}
                        (
                        {promotion.application_method?.value !== undefined &&
                          promotion.application_method.currency_code !==
                            undefined && (
                            <>
                              {promotion.application_method.type ===
                              "percentage"
                                ? `${promotion.application_method.value}%`
                                : convertToLocale({
                                    amount: +promotion.application_method.value,
                                    currency_code:
                                      promotion.application_method
                                        .currency_code,
                                  })}
                            </>
                          )}
                        )
                        {/* {promotion.is_automatic && (
                          <Tooltip content="This promotion is automatically applied">
                            <InformationCircleSolid className="inline text-zinc-400" />
                          </Tooltip>
                        )} */}
                      </span>
                    </Text>
                    {!promotion.is_automatic && (
                      <button
                        className="flex items-center"
                        onClick={() => {
                          if (!promotion.code) {
                            return
                          }

                          removePromotionCode(promotion.code)
                        }}
                        data-testid="remove-discount-button"
                      >
                        <Trash size={14} />
                        <span className="sr-only">
                          Remove discount code from order
                        </span>
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default DiscountCode
