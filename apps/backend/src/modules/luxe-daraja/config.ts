import LuxeDarajaProviderService, { type Options } from "./service"

let cachedKey: string | null = null
let cachedProvider: LuxeDarajaProviderService | null = null

export function getDarajaOptionsFromEnv(): Options | null {
  const consumerKey = process.env.DARAJA_CONSUMER_KEY
  const consumerSecret = process.env.DARAJA_CONSUMER_SECRET
  const shortCode = process.env.DARAJA_SHORTCODE
  const passkey = process.env.DARAJA_PASSKEY
  const callbackUrl = process.env.DARAJA_CALLBACK_URL
  const transactionType = process.env.DARAJA_TRANSACTION_TYPE
  const environment = process.env.DARAJA_ENVIRONMENT

  if (
    !consumerKey ||
    !consumerSecret ||
    !shortCode ||
    !passkey ||
    !callbackUrl ||
    !transactionType ||
    !environment
  ) {
    return null
  }

  return {
    consumerKey,
    consumerSecret,
    shortCode,
    passkey,
    callbackUrl,
    transactionType: transactionType as Options["transactionType"],
    environment: environment as Options["environment"],
  }
}

export function getSharedDarajaProvider(): LuxeDarajaProviderService | null {
  const options = getDarajaOptionsFromEnv()
  if (!options) {
    return null
  }

  const key = JSON.stringify(options)
  if (!cachedProvider || cachedKey !== key) {
    cachedProvider = new LuxeDarajaProviderService({}, options)
    cachedKey = key
  }

  return cachedProvider
}

export function resetSharedDarajaProvider(): void {
  cachedKey = null
  cachedProvider = null
}
