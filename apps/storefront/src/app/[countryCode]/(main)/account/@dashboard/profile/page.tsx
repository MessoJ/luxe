import { Metadata } from "next"

import {
  retrieveCustomer,
  retrieveCustomerDataDeletionRequest,
} from "@lib/data/customer"
import { listRegions } from "@lib/data/regions"
import DataDeletionRequest from "@modules/account/components/data-deletion-request"
import ProfileBillingAddress from "@modules/account/components/profile-billing-address"
import ProfileEmail from "@modules/account/components/profile-email"
import ProfileName from "@modules/account/components/profile-name"
import ProfilePhone from "@modules/account/components/profile-phone"
import { notFound } from "next/navigation"

export const metadata: Metadata = {
  title: "Profile",
  description: "View and edit your Luxe & Lace profile.",
}

export default async function Profile() {
  const customer = await retrieveCustomer()
  const regions = await listRegions()
  const dataDeletionRequest = await retrieveCustomerDataDeletionRequest()

  if (!customer || !regions) {
    notFound()
  }

  return (
    <div className="w-full space-y-6" data-testid="profile-page-wrapper">
      <div className="space-y-1.5 border-b border-line pb-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
          Personal details
        </p>
        <h1 className="font-serif text-[28px] font-normal leading-8 text-ink">
          Profile
        </h1>
        <p className="text-[14px] leading-[20px] text-ink-muted">
          View and update your name, email, Kenyan phone number, and default
          billing address.
        </p>
      </div>

      <div className="flex w-full flex-col gap-y-4">
        <ProfileName customer={customer} />
        <ProfileEmail customer={customer} />
        <ProfilePhone customer={customer} />
        <ProfileBillingAddress customer={customer} regions={regions} />
        <DataDeletionRequest request={dataDeletionRequest} />
      </div>
    </div>
  )
}
