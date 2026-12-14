import {
  listOrderReturnShippingOptions,
  retrieveOrder,
  retrieveOrderShipment,
} from "@lib/data/orders"
import OrderDetailsTemplate from "@modules/order/templates/order-details-template"
import { Metadata } from "next"
import { notFound } from "next/navigation"

type Props = {
  params: Promise<{ id: string }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  const order = await retrieveOrder(params.id).catch(() => null)

  if (!order) {
    notFound()
  }

  return {
    title: `Order #${order.display_id}`,
    description: `View your order`,
  }
}

export default async function OrderDetailPage(props: Props) {
  const params = await props.params
  const order = await retrieveOrder(params.id).catch(() => null)

  if (!order) {
    notFound()
  }

  const tracking = await retrieveOrderShipment(params.id)
    .then((shipment) => ({ shipment, error: undefined }))
    .catch((error: unknown) => ({
      shipment: null,
      error: error instanceof Error ? error.message : String(error),
    }))

  const returnOptions = await listOrderReturnShippingOptions(params.id)
    .then((options) => ({ options, error: undefined }))
    .catch((error: unknown) => ({
      options: [],
      error: error instanceof Error ? error.message : String(error),
    }))

  return (
    <OrderDetailsTemplate
      order={order}
      shipment={tracking.shipment}
      trackingError={tracking.error}
      returnShippingOptions={returnOptions.options}
      returnOptionsError={returnOptions.error}
    />
  )
}
