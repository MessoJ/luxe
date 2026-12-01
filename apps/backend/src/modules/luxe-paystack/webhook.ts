import { createHmac, timingSafeEqual } from "node:crypto";

const isHexSha512 = (signature: string) => /^[0-9a-f]{128}$/.test(signature);

const getHeader = (headers: Record<string, unknown>, name: string) => {
  const entry = Object.entries(headers).find(
    ([headerName]) => headerName.toLowerCase() === name,
  );

  return typeof entry?.[1] === "string" ? entry[1] : undefined;
};

const matchesSignature = (expected: Buffer, supplied: string) => {
  if (!isHexSha512(supplied)) {
    return false;
  }

  return timingSafeEqual(expected, Buffer.from(supplied, "hex"));
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const isPaystackChargeAmountConsistent = (payload: unknown) => {
  if (!isRecord(payload) || payload.event !== "charge.success") {
    return true;
  }

  const charge = payload.data;
  if (!isRecord(charge) || !isRecord(charge.metadata)) {
    return false;
  }

  return (
    typeof charge.amount === "number" &&
    Number.isInteger(charge.amount) &&
    typeof charge.currency === "string" &&
    typeof charge.metadata.amount_subunits === "number" &&
    Number.isInteger(charge.metadata.amount_subunits) &&
    typeof charge.metadata.currency_code === "string" &&
    charge.amount === charge.metadata.amount_subunits &&
    charge.currency.toUpperCase() ===
      charge.metadata.currency_code.toUpperCase()
  );
};

export const verifyPaystackWebhookSignature = (
  rawData: string | Buffer,
  headers: Record<string, unknown>,
  secretKey: string,
) => {
  const rawBody = Buffer.isBuffer(rawData) ? rawData : Buffer.from(rawData);
  const signature = getHeader(headers, "x-paystack-signature");
  if (!signature || !isHexSha512(signature)) {
    return false;
  }

  const expected = createHmac("sha512", secretKey).update(rawBody).digest();
  return matchesSignature(expected, signature);
};
