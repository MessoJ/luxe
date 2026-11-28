# Decisions and policies

This file is the source of truth for owner-approved policies and open decisions.

Legal text status: **pending legal review**.

## Returns

- Requests must be made within 14 days of delivery.
- Items must be unused and have their labels attached.
- Hygiene-sealed items are eligible only while the seal is intact.
- Wrong or defective items are handled separately, with no return-shipping charge.
- Refunds go to the original payment method after inspection.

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

## Open decisions

- VAT registration and rate: TBD.
- eTIMS: TBD.
- Hosting provider and region: TBD.
- Paystack business name: TBD.
- Daraja approval: TBD.
- Serif font choice: TBD.
