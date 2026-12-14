# Decisions and policies

This file is the source of truth for owner-approved policies and open decisions.

Legal text status: **pending legal review**.

## Returns

- Requests must be made within 14 days of delivery.
- Items must be unused and have their labels attached.
- Hygiene-sealed items are eligible only while the seal is intact.
- Wrong or defective items are handled separately, with no return-shipping charge.
- Refunds go to the original payment method after inspection.
- Non-defective return-shipping method and charge are not decided. No `is_return`
  shipping option is defined in the current seed, so the customer form falls
  back to support when no option is available. The fee-free wrong-or-defective
  path also needs a configured zero-cost option and a structured reason before
  it can be enabled in self-service.

## Reviews

- Verify reviews against a delivered order for that product.
- Reviews are moderated before publication.
- Allow one review per customer per product.
- Ratings are 1 to 5, with fit feedback.
- Do not include fake reviews in production; keep development-only fixtures out of production seeds.

## Search history

- Logged-in customers: keep the last 10 queries with 90-day rolling retention; allow deletion of one query or all queries; delete history with the account.
- Guests: store history in browser localStorage only; never send it to the server.
- Analytics: retain anonymous query counts only for 12 months.

## Admin branding

- Use “Luxe & Lace” as the Admin brand name and text wordmark, including the
  login, password reset and invite screens. Keep Medusa Admin as the dashboard
  and use its Admin SDK for custom screens. The final graphic logo remains TBD.

## Phase 6 & advertising decisions (2026-12-08)

- **Phase 6 approval:** Owner approved all pending Phase 6 proposals (including the `Free standard delivery over KES 5,000` Content Block announcement bar) and authorized full Phase 6b–6e implementation plus non-technical Admin UI/UX upgrades within the Medusa Admin SDK.
- **Ad-platform credentials & AI API key deferral:** Owner will supply Meta Pixel ID / CAPI token, TikTok Pixel ID / Events API token, GA4 Measurement ID, Google Ads Conversion ID / label (and Phase 8 AI API credentials later) after frontend and backend implementations are complete, for final live testing. No invented pixel IDs or tokens may be hardcoded in source or seed data; unconfigured integrations remain inert until configured in Owner-only Marketing Settings or environment variables.
- **Cookie consent legal text:** Legal review for Kenya Data Protection Act wording remains **pending legal review**; the storefront ships an equal-prominence Accept/Reject/Manage consent banner defaulting Google Consent Mode to `denied` and persisting consent choices server-side, ready for final legal wording sign-off.

## Open decisions

- VAT registration and rate: TBD.
- eTIMS: TBD.
- Hosting provider and region: TBD.
- Paystack business name: TBD.
- Daraja approval: TBD.
- Serif font choice: TBD.
- Ad-platform credentials (Meta, TikTok, GA4, Google Ads) and policy sign-off: pending owner input at final live testing.
- Kenya Data Protection Act cookie notice wording: pending legal review.
