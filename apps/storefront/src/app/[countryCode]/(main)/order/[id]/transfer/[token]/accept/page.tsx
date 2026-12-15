import { acceptTransferRequest } from "@lib/data/orders"
import ErrorMessage from "@modules/checkout/components/error-message"
import { Heading, Text } from "@modules/common/components/ui"
import TransferImage from "@modules/order/components/transfer-image"

export default async function TransferPage({
  params,
}: {
  params: Promise<{ id: string; token: string }>
}) {
  const { id, token } = await params

  const { success, error } = await acceptTransferRequest(id, token)

  return (
    <div className="mx-auto mb-20 mt-10 flex w-full max-w-xl flex-col items-start gap-y-4 px-4">
      <TransferImage />
      <div className="flex w-full flex-col gap-y-4">
        {success && (
          <>
            <Heading level="h1" className="font-serif text-[24px] font-normal text-ink">
              Order transferred
            </Heading>
            <Text className="text-[14px] text-ink-muted">
              Order {id} has been transferred to the new owner.
            </Text>
          </>
        )}
        {!success && (
          <>
            <Heading level="h1" className="font-serif text-[24px] font-normal text-ink">
              Could not accept transfer
            </Heading>
            <ErrorMessage
              error={
                error ||
                "This transfer link couldn't be accepted. It may have expired — request a fresh transfer from your account."
              }
              context="order"
              showSupportLink
            />
          </>
        )}
      </div>
    </div>
  )
}
