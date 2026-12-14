import { completeCartWorkflow } from "@medusajs/medusa/core-flows";
import { MedusaError } from "@medusajs/framework/utils";
import { LUXE_PAYSTACK_PROVIDER_ID } from "../../modules/luxe-paystack/constants";
import { toSubunits } from "../../modules/luxe-paystack/service";
import { assertDarajaCartPaymentConfirmed } from "./daraja-confirmed-payment";

completeCartWorkflow.hooks.validate(async ({ cart }) => {
  const paymentCollection = cart.payment_collection;
  const paymentSession = paymentCollection?.payment_sessions?.find(
    (session: { provider_id: string }) =>
      session.provider_id === LUXE_PAYSTACK_PROVIDER_ID,
  );

  if (paymentSession) {
    const cartTotalSubunits = toSubunits(cart.total);
    const paymentSessionData = paymentSession.data as
      | Record<string, unknown>
      | undefined;
    const sessionAmountSubunits =
      typeof paymentSessionData?.amount_subunits === "number"
        ? paymentSessionData.amount_subunits
        : Number.NaN;
    const currencyCodes = [
      cart.currency_code,
      paymentCollection.currency_code,
      paymentSession.currency_code,
      paymentSessionData?.currency_code,
    ].map((code) => String(code).toLowerCase());

    if (
      currencyCodes.some((code) => code !== "kes") ||
      toSubunits(paymentCollection.amount) !== cartTotalSubunits ||
      toSubunits(paymentSession.amount) !== cartTotalSubunits ||
      sessionAmountSubunits !== cartTotalSubunits
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Paystack payment amount and currency must match the current KES cart total.",
      );
    }
  }

  await assertDarajaCartPaymentConfirmed(cart);
});
