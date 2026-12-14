import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Badge, Button, Container, Heading, Input, Select } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import {
  SHIPMENT_STATUSES,
  type ShipmentStatus,
} from "../../../modules/luxe-order-tracking/constants"
import { sdk } from "../../lib/sdk"
import {
  formatNairobiTime,
  LuxeEmptyState,
  LuxePageHeader,
  LuxeSectionTabs,
  ORDERS_WORKSPACE_TABS,
} from "../../components/luxe-admin-ui"

const SHIPMENT_LABELS: Record<ShipmentStatus, string> = {
  accepted: "Order accepted",
  packing: "Packing order",
  dispatched: "Left dispatch hub",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
}

type Order = { id: string; display_id: number; email: string }
type ShipmentEvent = {
  event_id: string | null
  status: ShipmentStatus
  source: string
  courier: string | null
  estimated_delivery_at: string | null
  occurred_at: string
}
type Shipment = {
  id: string
  order_id: string
  status: ShipmentStatus
  courier: string | null
  estimated_delivery_at: string | null
  events: { milestones: ShipmentEvent[] }
}
type ShipmentResponse = { shipment: Shipment | null }

const ShipmentsPage = () => {
  const queryClient = useQueryClient()
  const [orderId, setOrderId] = useState("")
  const [status, setStatus] = useState<ShipmentStatus>("accepted")
  const [courier, setCourier] = useState("")
  const [eta, setEta] = useState("")
  const ordersQuery = useQuery({
    queryKey: ["luxe-shipment-orders"],
    queryFn: async () => {
      const response = await sdk.admin.order.list({
        limit: 50,
        order: "-created_at",
      })
      return response.orders as Order[]
    },
  })
  const shipmentQuery = useQuery({
    queryKey: ["luxe-shipment", orderId],
    enabled: Boolean(orderId),
    queryFn: () =>
      sdk.client.fetch<ShipmentResponse>(
        `/admin/orders/${encodeURIComponent(orderId)}/tracking`,
      ),
  })
  useEffect(() => {
    if (!orderId && ordersQuery.data?.length) {
      setOrderId(ordersQuery.data[0].id)
    }
  }, [orderId, ordersQuery.data])

  useEffect(() => {
    if (!shipmentQuery.isSuccess) {
      return
    }

    const shipment = shipmentQuery.data.shipment
    setStatus(shipment?.status ?? "accepted")
    setCourier(shipment?.courier ?? "")
    setEta(
      shipment?.estimated_delivery_at
        ? new Date(shipment.estimated_delivery_at).toISOString().slice(0, 16)
        : "",
    )
  }, [shipmentQuery.data, shipmentQuery.isSuccess])

  const updateShipment = useMutation({
    mutationFn: () =>
      sdk.client.fetch<ShipmentResponse>(
        `/admin/orders/${encodeURIComponent(orderId)}/tracking`,
        {
          method: "POST",
          body: {
            status,
            courier: courier.trim() || null,
            estimated_delivery_at: eta ? new Date(eta).toISOString() : null,
          },
        },
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["luxe-shipment", orderId],
      })
    },
  })

  const selectedOrder = ordersQuery.data?.find((order) => order.id === orderId)
  const shipment = shipmentQuery.data?.shipment

  return (
    <Container className="divide-y p-0 pb-24 sm:pb-6">
      <LuxePageHeader
        title="Shipments"
        description="Pick an order, choose the current delivery step for your customer, and log courier progress."
        badges={
          shipment ? (
            <Badge color={shipment.status === "delivered" ? "green" : "blue"}>
              {SHIPMENT_LABELS[shipment.status] ??
                shipment.status.replaceAll("_", " ")}
            </Badge>
          ) : null
        }
      />
      <LuxeSectionTabs label="Orders and dispatch views" items={ORDERS_WORKSPACE_TABS} />
      <div className="grid gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(18rem,0.85fr)_minmax(0,1.15fr)]">
        <section className="space-y-4" aria-label="Shipment order selection">
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Order</span>
            <Select value={orderId} onValueChange={setOrderId}>
              <Select.Trigger>
                <Select.Value placeholder="Choose an order" />
              </Select.Trigger>
              <Select.Content>
                {(ordersQuery.data ?? []).map((order) => (
                  <Select.Item key={order.id} value={order.id}>
                    Order #{order.display_id} · {order.email}
                  </Select.Item>
                ))}
              </Select.Content>
            </Select>
          </label>
          {ordersQuery.isError && (
            <p role="alert">
              Could not load orders: {ordersQuery.error.message}
            </p>
          )}
          {selectedOrder && <p>Selected order #{selectedOrder.display_id}</p>}
          {shipmentQuery.isError && (
            <p role="alert">
              Could not load shipment: {shipmentQuery.error.message}
            </p>
          )}
          {shipmentQuery.isLoading && <p>Loading shipment…</p>}
          {shipmentQuery.isSuccess && (
            <>
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Delivery stage</span>
                <Select
                  value={status}
                  onValueChange={(value) => setStatus(value as ShipmentStatus)}
                >
                  <Select.Trigger>
                    <Select.Value />
                  </Select.Trigger>
                  <Select.Content>
                    {SHIPMENT_STATUSES.map((value) => (
                      <Select.Item key={value} value={value}>
                        {SHIPMENT_LABELS[value] ?? value.replaceAll("_", " ")}
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select>
              </label>
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Courier</span>
                <Input
                  value={courier}
                  onChange={(event) => setCourier(event.target.value)}
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Estimated delivery</span>
                <Input
                  type="datetime-local"
                  value={eta}
                  onChange={(event) => setEta(event.target.value)}
                />
              </label>
              {updateShipment.isError && (
                <p role="alert">
                  Could not save shipment: {updateShipment.error.message}
                </p>
              )}
              <Button
                disabled={!orderId || updateShipment.isPending}
                isLoading={updateShipment.isPending}
                onClick={() => updateShipment.mutate()}
              >
                Save shipment
              </Button>
            </>
          )}
        </section>
        <section className="space-y-4" aria-label="Shipment history">
          <Heading level="h2" className="text-base">
            Delivery progress &amp; milestones
          </Heading>
          {shipment ? (
            <>
              <div className="grid grid-cols-5 gap-1.5" aria-label="Delivery steps">
                {SHIPMENT_STATUSES.map((stepStatus, stepIdx) => {
                  const currentIdx = SHIPMENT_STATUSES.indexOf(shipment.status)
                  const reached = stepIdx <= currentIdx
                  return (
                    <div
                      key={stepStatus}
                      className={`rounded-md border px-2 py-2 text-center text-[11px] font-medium ${
                        reached
                          ? "border-ui-border-interactive bg-ui-bg-subtle text-ui-fg-base"
                          : "border-ui-border-base text-ui-fg-muted"
                      }`}
                    >
                      {SHIPMENT_LABELS[stepStatus]}
                    </div>
                  )
                })}
              </div>
              <ol className="space-y-2.5">
                {[...(shipment.events?.milestones ?? [])]
                  .reverse()
                  .map((event, index) => (
                    <li
                      key={`${event.event_id ?? event.occurred_at}-${index}`}
                      className="rounded-lg border border-ui-border-base p-3 text-sm"
                    >
                      <p className="font-medium">
                        {SHIPMENT_LABELS[event.status] ??
                          event.status.replaceAll("_", " ")}
                      </p>
                      <p className="text-xs text-ui-fg-subtle">
                        Updated via {event.source} ·{" "}
                        {formatNairobiTime(event.occurred_at)}
                      </p>
                      {event.courier && (
                        <p className="mt-1 text-xs">Courier: {event.courier}</p>
                      )}
                      {event.estimated_delivery_at && (
                        <p className="text-xs text-ui-fg-subtle">
                          Estimated arrival:{" "}
                          {formatNairobiTime(event.estimated_delivery_at)}
                        </p>
                      )}
                    </li>
                  ))}
              </ol>
            </>
          ) : orderId ? (
            <LuxeEmptyState
              title="No delivery milestones yet"
              description="Save a delivery stage above to create the first customer tracking update for this order."
            />
          ) : (
            <LuxeEmptyState
              title="Choose an order"
              description="Select any recent customer order to view its current stage or post a delivery update."
            />
          )}
        </section>
      </div>
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Orders & dispatch",
  rank: 2,
})

export default ShipmentsPage
