import { Metadata } from "next"
import { notFound } from "next/navigation"

import { retrieveCustomer } from "@lib/data/customer"
import { getRegion } from "@lib/data/regions"
import AddressBook from "@modules/account/components/address-book"

export const metadata: Metadata = {
  title: "Addresses",
  description: "View and manage your saved shipping addresses.",
}

export default async function Addresses(props: {
  params: Promise<{ countryCode: string }>
}) {
  const params = await props.params
  const { countryCode } = params
  const customer = await retrieveCustomer()
  const region = await getRegion(countryCode)

  if (!customer || !region) {
    notFound()
  }

  return (
    <div className="w-full space-y-6" data-testid="addresses-page-wrapper">
      <div className="space-y-1.5 border-b border-line pb-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
          Saved locations
        </p>
        <h1 className="font-serif text-[28px] font-normal leading-8 text-ink">
          Shipping Addresses
        </h1>
        <p className="text-[14px] leading-[20px] text-ink-muted">
          Save your Nairobi estate, Pick-Up Mtaani spot, or countrywide delivery
          addresses for faster discreet checkout.
        </p>
      </div>
      <AddressBook customer={customer} region={region} />
    </div>
  )
}
