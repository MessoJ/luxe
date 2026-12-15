# Luxe & Lace — Storefront Error Inventory & UI Specification

Every user-facing error across `apps/storefront` follows the `write-better-error-messages` contract:
**Outcome + Honest Cause + Reassurance + Concrete Next Step (+ Escape Route for blocking steps)**.

Tone rules:
- Calm, accountable, discreet-by-default luxury tone — never `"Oops"`, `"Whoops"`, `"uh-oh"`, or `"Something went wrong"` without a cause and next step.
- Zero developer jargon: never surface React error codes, `FetchError`, stack traces, HTTP `5xx` codes, `cart_id`, or `variant_id`.
- Semantic Luxe tokens only (`border-danger/30 bg-danger/5 text-danger` for errors, `border-warning/30 bg-surface text-ink` for warnings, `role="alert"` / `aria-invalid` / `aria-describedby` for accessibility).

---

## A. Checkout — Shipping & Billing Address (`step=address`)

| Surface | Trigger | Customer-Safe Copy Pattern | UI Component |
| :--- | :--- | :--- | :--- |
| First / Last name | Empty on submit | `"Enter your first name."` / `"Enter your last name."` | `<Input error={...} />` |
| Delivery area / town | No Kenya area selected | `"Select a delivery area or town so we can calculate shipping."` | `<select aria-invalid>` + inline `<p role="alert">` |
| Street, estate, or building | Empty on submit | `"Enter your street, estate, or building so our rider can find you."` | `<Input error={...} />` |
| Email | Empty or invalid syntax | `"Enter your email address for order updates."` / `"Enter a valid email address, like name@example.com."` | `<Input error={...} />` |
| Kenya Phone | Empty or invalid format | `"Enter a Kenya mobile number for delivery updates and M-Pesa."` / `"Enter a valid Kenya mobile number, like 0712 345 678 or +254 712 345 678."` | `<Input error={...} />` |
| Billing address (`!sameAsBilling`) | Missing first/last name, street, postal code | Field-specific required prompt | `<Input error={...} />` |
| Address submit summary / server error | Validation blocked or `setAddresses` throws | `"Check the highlighted fields above to continue."` / `formatCustomerError(..., "checkout")` | `<ErrorMessage context="checkout" showSupportLink />` |

## B. Checkout — Delivery (`step=delivery`)

| Surface | Trigger | Customer-Safe Copy Pattern | UI Component |
| :--- | :--- | :--- | :--- |
| Shipping price calculation | `calculatePriceForShippingOption` fails | `"We're having trouble loading delivery prices right now. Your details are saved — try again in a moment."` + Retry button | `<ErrorMessage context="checkout" actionLabel="Try again" onAction={...} />` |
| Method selection | No option selected on submit | `"Select an available delivery method to continue."` | `<ErrorMessage context="checkout" />` |
| Pick-Up Mtaani agent | `< 2` chars | `"Enter the Pick-Up Mtaani agent or pickup point name."` | `<Input error={...} />` |
| Fargo Courier branch | `< 3` chars | `"Enter your town and nearest Fargo branch or street address."` | `<Input error={...} />` |
| Save delivery details | `saveShippingAddressDetails` / `setShippingMethod` throws | `formatCustomerError(..., "checkout")` | `<ErrorMessage context="checkout" />` |

## C. Checkout — Promo Code & Guest Email Verification

| Surface | Trigger | Customer-Safe Copy Pattern | UI Component |
| :--- | :--- | :--- | :--- |
| Promo code input | Empty on Apply | `"Enter a promo code before applying."` | `<Input error={...} />` |
| Invalid / expired / ineligible code | `applyPromotions` throws promo/coupon error | `"That promo code isn't valid or has expired. Double-check the spelling or continue without a code."` | `<ErrorMessage context="promo" />` |
| Guest verification request | `requestGuestEmailVerification` fails | `formatCustomerError(..., "account")` | `<ErrorMessage context="account" />` |
| `/verify-email` confirm | Missing token or expired link | `"This verification link is invalid, expired, or has already been used. Request a fresh link from checkout."` | `<ErrorMessage context="account" showSupportLink />` |

## D. Checkout — Payment & Order Placement (`step=payment` & `step=review`)

| Surface | Trigger | Customer-Safe Copy Pattern | UI Component |
| :--- | :--- | :--- | :--- |
| Payment method init | `initiatePaymentSession` fails | `formatCustomerError(..., "payment")` — reassures `"you haven't been charged."` | `<ErrorMessage context="payment" />` |
| Paystack checkout URL | Missing or non-Paystack URL | `"The secure Paystack checkout link isn't ready yet. You haven't been charged — go back to Payment and try again."` | `<ErrorMessage context="payment" />` |
| M-Pesa STK declined / failed | `pollPhase === "failed"` | `"The M-Pesa payment wasn't completed and you haven't been charged. Check your M-Pesa balance or send a new prompt."` | `<ErrorMessage context="payment" />` |
| M-Pesa timeout | `MPESA_MAX_POLL_ATTEMPTS` reached | `"We haven't received confirmation yet. You won't be charged twice — tap Check again or Send a new prompt."` | Calm surface callout + `Check again` / `Send a new prompt` |
| M-Pesa check before confirmation | User taps `"I've paid"` while still pending | `"We haven't received confirmation from M-Pesa yet. Approve the prompt on your phone, then check again."` | `<ErrorMessage context="payment" />` |
| M-Pesa resend prompt failure | `resendMpesaPrompt` fails | `formatCustomerError(..., "payment")` | `<ErrorMessage context="payment" />` |
| Paid M-Pesa but order placement fails | `placeOrder()` throws after capture | `"We received your payment, but couldn't finish placing the order automatically. Contact us with your M-Pesa reference so we can confirm it right away."` | `<ErrorMessage context="payment" showSupportLink />` |
| Stripe card / validation / network errors | `stripe.confirmPayment` returns `error` | `getPaymentErrorMessage(error)` — always includes `"You haven't been charged."` + next step | `<ErrorMessage context="payment" />` |

## E. Bag, Quick-Add & Lookbook

| Surface | Trigger | Customer-Safe Copy Pattern | UI Component |
| :--- | :--- | :--- | :--- |
| Missing variant / size | `"Missing variant ID"` / no size picked | `"Select a size and colour before adding this item to your bag."` | Inline button disabled + `formatCustomerError(..., "cart")` |
| Out of stock | Inventory error from Medusa | `"This size or colour is no longer in stock. Choose another option to continue."` | `<ErrorMessage context="cart" />` |
| Incomplete Lookbook | `< 2` or missing look items | `"Select a colour and size for every piece in the look before adding it to your bag."` | `<ErrorMessage context="cart" />` |
| Bag header count refresh | `refreshCart` fails in `CartDropdown` | `"Bag count couldn't refresh. Open your bag to check your items."` | Floating alert pill (`border-danger/30 bg-surface text-danger`) |
| Guest-to-account bag link | `!cart.customer_id` while signed in | `"We couldn't link your guest bag to your account yet. Your items are still saved — try linking again."` | `<CartMismatchBanner>` (semantic `border-warning/30 bg-surface text-ink`) |

## F. Account — Auth, Profile, Addresses, Transfers & Data Deletion

| Surface | Trigger | Customer-Safe Copy Pattern | UI Component |
| :--- | :--- | :--- | :--- |
| Sign-in fields | Invalid email or empty password | `"Enter a valid email address, like name@example.com."` / `"Enter your password."` | `<Input error={...} />` |
| Sign-in server error | Wrong credentials (`401`) | `"Those sign-in details didn't match. Check your email and password, or create a new account."` | `<ErrorMessage context="account" />` |
| Register fields | Missing name, invalid email/phone, short password | `"Password must be at least 8 characters."` + Kenya phone / email checks | `<Input error={...} />` |
| Register server error | Duplicate email / verification fail | `"An account with this email already exists. Sign in instead, or use a different email."` | `<ErrorMessage context="account" />` |
| Add / Edit address | Missing required fields or invalid phone | Field errors on `<Input error={...} />` + `<ErrorMessage context="account" />` | Modal form |
| Delete address failure | `deleteCustomerAddress` fails | `"We couldn't remove that address right now. Please try again."` | `<ErrorMessage context="account" />` |
| Profile password edit | Unsupported self-serve password change | `"Password changes are handled through our support team or password reset link so your account stays secure."` | `<AccountInfo errorMessage={...} />` |
| Order transfer request | Empty order ID or `createTransferRequest` error | `"Enter your order ID (for example, order_01...) before requesting a transfer."` / `<ErrorMessage context="order" />` | `<ErrorMessage context="order" />` |
| Data deletion request | `requestCustomerDataDeletion` error | `formatCustomerError(..., "account")` | `<ErrorMessage context="account" />` |

## G. Orders, Tracking & Returns

| Surface | Trigger | Customer-Safe Copy Pattern | UI Component |
| :--- | :--- | :--- | :--- |
| Order tracking load error | `getOrderShipment` returns error | `"Tracking updates couldn't be loaded right now. Check back shortly or contact us with your order number."` | `<ErrorMessage context="order" showSupportLink />` |
| Return load / eligibility | Load error or outside 14-day window | `<ErrorMessage context="order" showSupportLink />` / `"Return requests are available within 14 days of confirmed delivery."` | `<ErrorMessage context="order" />` |
| Return submit validation | No items checked | `"Select at least one item you would like to return."` | `<ErrorMessage context="order" />` |
| Order transfer accept/decline | `acceptTransferRequest` / `declineTransferRequest` error | `<ErrorMessage context="order" />` | `<ErrorMessage context="order" />` |

## H. Search, Catalog & Luxe AI Stylist

| Surface | Trigger | Customer-Safe Copy Pattern | UI Component |
| :--- | :--- | :--- | :--- |
| Rate limiting (`429`) | Repeated rapid requests | `"Too many attempts in a short time. Wait a moment and try again."` | `formatCustomerError` |
| Try-on image upload | Oversized / invalid image type | `"That photo couldn't be uploaded. Use a JPG, PNG, or WebP image under 8 MB."` | `formatCustomerError` |
| AI chat / safety error | Network or filter rejection | Friendly inline message in Luxe AI drawer preserving conversation state | `ai-tryon-error` alert |

## I. Route & Global Boundaries

| Surface | Trigger | Customer-Safe Copy Pattern | UI Component |
| :--- | :--- | :--- | :--- |
| `global-error.tsx` | Uncaught root error | `<StorefrontErrorState context="general" />` | `StorefrontErrorState` |
| `(main)/error.tsx` | Storefront page render error | `<StorefrontErrorState context="general" />` | `StorefrontErrorState` |
| `(checkout)/error.tsx` | Checkout route render error | `<StorefrontErrorState context="checkout" />` | `StorefrontErrorState` |
