"use server"

import { sdk } from "@lib/config"
import { getAuthHeaders, getCacheTag } from "./cookies"
import { revalidateTag } from "next/cache"

export type ReturnRequestState = {
  success: boolean
  error: string | null
  returnId: string | null
}

export const createCustomerReturnRequest = async (
  _previousState: ReturnRequestState,
  formData: FormData,
): Promise<ReturnRequestState> => {
  const orderId = formData.get("order_id")
  const optionId = formData.get("return_shipping_option_id")
  const selectedItemIds = formData.getAll("item_id")
  const consent = formData.get("condition_attested")
  const hygieneConsent = formData.get("hygiene_seal_attested")

  if (
    typeof orderId !== "string" ||
    typeof optionId !== "string" ||
    selectedItemIds.length === 0 ||
    consent !== "yes"
  ) {
    return {
      success: false,
      error: "Select at least one item and confirm the return conditions.",
      returnId: null,
    }
  }

  const quantities = new Map<string, number>()
  for (const id of selectedItemIds) {
    if (typeof id !== "string" || !id) {
      continue
    }
    const rawQuantity = formData.get(`quantity:${id}`)
    const quantity = typeof rawQuantity === "string" ? Number(rawQuantity) : 0
    if (!Number.isInteger(quantity) || quantity <= 0) {
      return {
        success: false,
        error: "Each selected item needs a valid return quantity.",
        returnId: null,
      }
    }
    quantities.set(id, quantity)
  }

  if (quantities.size === 0) {
    return {
      success: false,
      error: "Select at least one item to return.",
      returnId: null,
    }
  }

  const itemNote = [
    "Customer confirms the item is unused and its labels are attached.",
    ...(hygieneConsent === "yes"
      ? ["Customer confirms the hygiene seal is intact."]
      : []),
  ].join(" ")

  try {
    const headers = await getAuthHeaders()
    const { return: createdReturn } = await sdk.client.fetch<{
      return: { id: string }
    }>("/store/returns", {
      method: "POST",
      headers,
      body: {
        order_id: orderId,
        items: [...quantities].map(([id, quantity]) => ({
          id,
          quantity,
          note: itemNote,
        })),
        return_shipping: { option_id: optionId },
        note: "Customer return request. Please inspect item condition and hygiene seal before receiving.",
      },
    })

    const ordersTag = await getCacheTag("orders")
    revalidateTag(ordersTag, { expire: 0 })

    return { success: true, error: null, returnId: createdReturn.id }
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "The return request could not be submitted.",
      returnId: null,
    }
  }
}
