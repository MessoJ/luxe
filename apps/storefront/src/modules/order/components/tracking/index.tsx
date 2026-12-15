import type { OrderShipment } from "@lib/data/orders"
import type { HttpTypes } from "@medusajs/types"
import ErrorMessage from "@modules/checkout/components/error-message"
import OrderTrackingMap from "./route-map"

type OrderTrackingProps = {
  order?: HttpTypes.StoreOrder | null
  shipment: OrderShipment | null
  error?: string
}

const OrderTracking = ({ order, shipment, error }: OrderTrackingProps) => {
  const milestones = shipment?.events?.milestones ?? []

  return (
    <section
      className="rounded-card border border-line bg-canvas p-5"
      aria-labelledby="order-tracking-heading"
      data-testid="order-tracking"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="order-tracking-heading"
          className="font-serif text-[20px] font-normal leading-7 text-ink"
        >
          Track delivery
        </h2>
        {shipment ? (
          <span className="rounded-pill border border-line bg-surface px-3 py-1 text-[11px] font-medium capitalize text-ink">
            {shipment.status.replaceAll("_", " ")}
          </span>
        ) : null}
      </div>

      {error ? (
        <ErrorMessage
          error={
            error ||
            "Tracking updates couldn't be loaded right now. Check back shortly or contact us with your order number."
          }
          context="order"
          showSupportLink
          className="mt-3"
        />
      ) : (
        <>
          <OrderTrackingMap order={order} shipment={shipment} />

          {shipment ? (
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-ink-muted">
                <span>
                  Current status:{" "}
                  <strong className="font-medium capitalize text-ink">
                    {shipment.status.replaceAll("_", " ")}
                  </strong>
                </span>
                {shipment.courier ? (
                  <span>
                    Courier:{" "}
                    <strong className="font-medium text-ink">
                      {shipment.courier}
                    </strong>
                  </span>
                ) : null}
                {shipment.estimated_delivery_at ? (
                  <span>
                    Estimated delivery:{" "}
                    <strong className="font-medium text-ink">
                      {new Date(shipment.estimated_delivery_at).toLocaleString(
                        "en-KE"
                      )}
                    </strong>
                  </span>
                ) : null}
              </div>

              {milestones.length > 0 ? (
                <ol className="space-y-3 border-t border-line pt-3">
                  {milestones.map((event, index) => (
                    <li
                      key={`${event.event_id ?? event.occurred_at}-${index}`}
                      className="border-l-2 border-ink/25 pl-3"
                    >
                      <p className="text-[13px] font-medium capitalize text-ink">
                        {event.status.replaceAll("_", " ")}
                      </p>
                      <p className="text-[12px] text-ink-muted">
                        {new Date(event.occurred_at).toLocaleString("en-KE")}
                      </p>
                    </li>
                  ))}
                </ol>
              ) : null}
            </div>
          ) : (
            <p className="mt-3 text-[13px] text-ink-muted">
              Delivery milestones will update live once the parcel is scanned
              for dispatch from our Nairobi hub.
            </p>
          )}
        </>
      )}
    </section>
  )
}

export default OrderTracking
