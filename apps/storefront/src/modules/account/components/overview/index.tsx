import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { ArrowRight, ChevronRight, MapPin, Package, UserCheck } from "lucide-react"

type OverviewProps = {
  customer: HttpTypes.StoreCustomer | null
  orders: HttpTypes.StoreOrder[] | null
}

const Overview = ({ customer, orders }: OverviewProps) => {
  const completion = getProfileCompletion(customer)
  const addressCount = customer?.addresses?.length || 0
  const orderCount = orders?.length || 0
  const displayName =
    customer?.first_name?.trim() || customer?.email?.split("@")[0] || "there"

  return (
    <div className="space-y-8" data-testid="overview-page-wrapper">
      <div className="flex flex-col justify-between gap-3 border-b border-line pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
            Account overview
          </p>
          <h1
            className="mt-1 font-serif text-[28px] font-normal leading-8 text-ink sm:text-[32px] sm:leading-[38px]"
            data-testid="welcome-message"
            data-value={customer?.first_name}
          >
            Hello {displayName}
          </h1>
        </div>
        <span className="inline-flex w-fit items-center gap-1.5 rounded-pill border border-line bg-canvas px-3.5 py-1.5 text-[12px] text-ink-muted">
          Signed in as{" "}
          <span
            className="font-semibold text-ink"
            data-testid="customer-email"
            data-value={customer?.email}
          >
            {customer?.email}
          </span>
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <LocalizedClientLink
          href="/account/profile"
          prefetch={false}
          className="group rounded-tile border border-line bg-canvas p-5 transition-colors hover:border-ink/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
              Profile
            </span>
            <UserCheck size={16} className="text-ink-muted" aria-hidden="true" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span
              className="font-serif text-[32px] leading-none tabular-nums text-ink"
              data-testid="customer-profile-completion"
              data-value={completion}
            >
              {completion}%
            </span>
            <span className="text-[12px] text-ink-muted">Completed</span>
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-pill bg-line">
            <div
              className="h-full rounded-pill bg-ink transition-all"
              style={{ width: `${completion}%` }}
            />
          </div>
        </LocalizedClientLink>

        <LocalizedClientLink
          href="/account/addresses"
          prefetch={false}
          className="group rounded-tile border border-line bg-canvas p-5 transition-colors hover:border-ink/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
              Addresses
            </span>
            <MapPin size={16} className="text-ink-muted" aria-hidden="true" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span
              className="font-serif text-[32px] leading-none tabular-nums text-ink"
              data-testid="addresses-count"
              data-value={addressCount}
            >
              {addressCount}
            </span>
            <span className="text-[12px] text-ink-muted">Saved</span>
          </div>
          <p className="mt-2.5 text-[12px] font-medium text-ink group-hover:underline">
            Manage delivery spots
          </p>
        </LocalizedClientLink>

        <LocalizedClientLink
          href="/account/orders"
          prefetch={false}
          className="group rounded-tile border border-line bg-canvas p-5 transition-colors hover:border-ink/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
              Orders
            </span>
            <Package size={16} className="text-ink-muted" aria-hidden="true" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-serif text-[32px] leading-none tabular-nums text-ink">
              {orderCount}
            </span>
            <span className="text-[12px] text-ink-muted">Placed</span>
          </div>
          <p className="mt-2.5 text-[12px] font-medium text-ink group-hover:underline">
            Track or request return
          </p>
        </LocalizedClientLink>
      </div>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-[22px] font-normal leading-7 text-ink">
            Recent orders
          </h2>
          {orders && orders.length > 0 ? (
            <LocalizedClientLink
              href="/account/orders"
              prefetch={false}
              className="inline-flex items-center gap-1 text-[13px] font-medium text-ink hover:underline"
            >
              <span>View all</span>
              <ArrowRight size={14} aria-hidden="true" />
            </LocalizedClientLink>
          ) : null}
        </div>

        <ul className="flex flex-col gap-3" data-testid="orders-wrapper">
          {orders && orders.length > 0 ? (
            orders.slice(0, 5).map((order) => (
              <li
                key={order.id}
                data-testid="order-wrapper"
                data-value={order.id}
              >
                <LocalizedClientLink
                  href={`/account/orders/details/${order.id}`}
                  className="flex items-center justify-between gap-4 rounded-tile border border-line bg-canvas p-4 transition-colors hover:border-ink/40"
                >
                  <div className="grid flex-1 grid-cols-2 gap-x-4 gap-y-1 text-[13px] sm:grid-cols-3">
                    <div>
                      <span className="block text-[11px] uppercase tracking-[0.08em] text-ink-muted">
                        Date placed
                      </span>
                      <span
                        className="font-medium text-ink"
                        data-testid="order-created-date"
                      >
                        {new Date(order.created_at).toDateString()}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] uppercase tracking-[0.08em] text-ink-muted">
                        Order number
                      </span>
                      <span
                        className="font-medium tabular-nums text-ink"
                        data-testid="order-id"
                        data-value={order.display_id}
                      >
                        #{order.display_id}
                      </span>
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <span className="block text-[11px] uppercase tracking-[0.08em] text-ink-muted">
                        Total
                      </span>
                      <span
                        className="font-semibold tabular-nums text-ink"
                        data-testid="order-amount"
                      >
                        {convertToLocale({
                          amount: order.total,
                          currency_code: order.currency_code,
                        })}
                      </span>
                    </div>
                  </div>
                  <span
                    className="flex size-9 shrink-0 items-center justify-center rounded-pill border border-line bg-surface text-ink"
                    data-testid="open-order-button"
                  >
                    <span className="sr-only">
                      Go to order #{order.display_id}
                    </span>
                    <ChevronRight size={16} aria-hidden="true" />
                  </span>
                </LocalizedClientLink>
              </li>
            ))
          ) : (
            <li className="rounded-tile border border-dashed border-line bg-canvas/60 p-6 text-center">
              <p
                className="text-[14px] text-ink-muted"
                data-testid="no-orders-message"
              >
                No recent orders
              </p>
              <LocalizedClientLink
                href="/store"
                prefetch={false}
                className="mt-3 inline-flex h-10 items-center justify-center rounded-pill bg-ink px-5 text-[13px] font-medium text-surface transition-opacity hover:opacity-90"
              >
                Browse collection
              </LocalizedClientLink>
            </li>
          )}
        </ul>
      </section>
    </div>
  )
}

const getProfileCompletion = (customer: HttpTypes.StoreCustomer | null) => {
  let count = 0

  if (!customer) {
    return 0
  }

  if (customer.email) {
    count++
  }

  if (customer.first_name && customer.last_name) {
    count++
  }

  if (customer.phone) {
    count++
  }

  const billingAddress = customer.addresses?.find(
    (addr) => addr.is_default_billing
  )

  if (billingAddress) {
    count++
  }

  return (count / 4) * 100
}

export default Overview
