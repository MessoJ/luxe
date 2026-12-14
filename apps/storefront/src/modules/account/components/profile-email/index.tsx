import { HttpTypes } from "@medusajs/types"

type ProfileEmailProps = {
  customer: HttpTypes.StoreCustomer
}

export default function ProfileEmail({ customer }: ProfileEmailProps) {
  return (
    <section
      className="text-small-regular space-y-2"
      aria-labelledby="profile-email-label"
      data-testid="account-email-editor"
    >
      <h2
        id="profile-email-label"
        className="uppercase text-ui-fg-base"
      >
        Email
      </h2>
      <p className="font-semibold" data-testid="current-info">
        {customer.email}
      </p>
      <p className="text-ui-fg-subtle">
        Email changes are not available from your account yet.
      </p>
    </section>
  )
}
